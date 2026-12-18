import { getFirestore, doc, setDoc, getDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { auth, configured } from "./firebase.js";
import { isFirestorePermissionDenied } from "./core/firestore-errors.mjs";

const REQUIRED_HOUSEHOLD_ID = "edgastos-familia";
export const db = configured && auth ? getFirestore(auth.app) : null;

function newProbeId() {
  return globalThis.crypto?.randomUUID?.() || ("probe-" + Math.random().toString(36).slice(2) + "-" + Date.now());
}
function errorCode(error) { return String(error?.code || "unknown"); }

export function createFirestorePersistenceProbe(database = db) {
  return {
    async healthCheck(user) {
      if (!database || !user?.uid) return { ok: false, code: "FIRESTORE_OR_USER_UNAVAILABLE" };
      const ref = doc(database, "_cucs_healthchecks", user.uid, "probes", newProbeId());
      const nonce = newProbeId();
      let result = { ok: false, code: "FIRESTORE_HEALTH_CHECK_FAILED" };
      let written = false;
      try {
        await setDoc(ref, { nonce, createdAt: Date.now(), purpose: "cucs-health-check" });
        written = true;
        const snapshot = await getDoc(ref);
        const ok = snapshot.exists() && snapshot.data().nonce === nonce;
        result = { ok, code: ok ? "FIRESTORE_READ_WRITE_OK" : "FIRESTORE_READ_BACK_MISMATCH" };
      } catch (error) {
        result = {
          ok: false,
          code: isFirestorePermissionDenied(error) ? "FIRESTORE_PERMISSION_DENIED" : "FIRESTORE_HEALTH_CHECK_FAILED",
          errorCode: errorCode(error),
          message: String(error?.message || "Falha no teste do Firestore.")
        };
      }
      if (written) {
        try { await deleteDoc(ref); }
        catch (error) {
          return { ok: false, code: "FIRESTORE_PROBE_CLEANUP_FAILED", errorCode: errorCode(error),
            message: String(error?.message || "Não foi possível remover o documento temporário.") };
        }
      }
      return result;
    }
  };
}

// Os quatro cenários são independentes: uma falha privada não impede o teste
// familiar. Códigos individuais são preservados para diagnóstico.
export function createFirestoreAuthorizationProbe(database = db) {
  return async user => {
    if (!database || !user?.uid) return { ok: false, code: "FIRESTORE_OR_USER_UNAVAILABLE" };
    const id = newProbeId();
    const ownRef = doc(database, "users", user.uid, "cucs_probes", id);
    const foreignRef = doc(database, "users", "cucs-forbidden-account-probe", "cucs_probes", id);
    const sharedRef = doc(database, "shared", REQUIRED_HOUSEHOLD_ID, "_cucs_probes", user.uid + "-" + id);
    const foreignSharedRef = doc(database, "shared", "cucs-forbidden-household", "_cucs_probes", id);
    const nonce = newProbeId();
    const out = {
      ok: false, allowedCase: false, deniedCase: false, sharedAllowedCase: false,
      householdDeniedCase: false, deniedReadCode: "NOT_RUN", householdDeniedReadCode: "NOT_RUN",
      caseErrors: {}, failedAssertions: [], code: "FIRESTORE_AUTHZ_TEST_INCOMPLETE"
    };
    const cleanup = [];
    const attempt = async (name, fn) => {
      try { await fn(); }
      catch (error) { out.caseErrors[name] = errorCode(error); }
    };

    await attempt("private_allowed", async () => {
      await setDoc(ownRef, { nonce, purpose: "cucs-authorization-probe" });
      cleanup.push(ownRef);
      const s = await getDoc(ownRef);
      out.allowedCase = s.exists() && s.data().nonce === nonce;
    });
    await attempt("private_denied", async () => {
      try { await getDoc(foreignRef); out.deniedReadCode = "READ_ALLOWED_UNEXPECTEDLY"; }
      catch (error) { out.deniedReadCode = errorCode(error); out.deniedCase = isFirestorePermissionDenied(error); }
    });
    await attempt("shared_allowed", async () => {
      await setDoc(sharedRef, { nonce, createdBy: user.uid, purpose: "cucs-household-authorization-probe" });
      cleanup.push(sharedRef);
      const s = await getDoc(sharedRef);
      out.sharedAllowedCase = s.exists() && s.data().nonce === nonce;
    });
    await attempt("foreign_household_denied", async () => {
      try { await getDoc(foreignSharedRef); out.householdDeniedReadCode = "READ_ALLOWED_UNEXPECTEDLY"; }
      catch (error) { out.householdDeniedReadCode = errorCode(error); out.householdDeniedCase = isFirestorePermissionDenied(error); }
    });

    const cleanupErrors = [];
    for (const ref of cleanup) {
      try { await deleteDoc(ref); } catch (error) { cleanupErrors.push(errorCode(error)); }
    }
    if (cleanupErrors.length) {
      out.code = "FIRESTORE_AUTHZ_PROBE_CLEANUP_FAILED";
      out.failedStage = "cleanup";
      out.cleanupErrorCodes = cleanupErrors;
      out.failedAssertions.push("cleanup");
      return out;
    }
    if (!out.allowedCase) out.failedAssertions.push("private_allowed");
    if (!out.deniedCase) out.failedAssertions.push("private_denied");
    if (!out.sharedAllowedCase) out.failedAssertions.push("shared_allowed");
    if (!out.householdDeniedCase) out.failedAssertions.push("household_denied");
    out.ok = out.failedAssertions.length === 0;
    out.code = out.ok ? "FIRESTORE_AUTHZ_PRIVATE_AND_HOUSEHOLD_OK" : "FIRESTORE_AUTHZ_TEST_INCOMPLETE";
    out.failedStage = out.ok ? null : out.failedAssertions[0];
    return out;
  };
}
