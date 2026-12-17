import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { auth, configured } from "./firebase.js";

const REQUIRED_HOUSEHOLD_ID = "edgastos-familia";
export const db = configured && auth ? getFirestore(auth.app) : null;

function newProbeId() {
  return globalThis.crypto?.randomUUID?.()
    || ("probe-" + Math.random().toString(36).slice(2) + "-" + Date.now());
}

// Health check real e isolado: grava, lê, compara e remove um documento
// temporário. Nunca toca em lançamentos financeiros.
export function createFirestorePersistenceProbe(database = db) {
  return {
    async healthCheck(user) {
      if (!database || !user?.uid) {
        return { ok: false, code: "FIRESTORE_OR_USER_UNAVAILABLE" };
      }
      const probeRef = doc(database, "_cucs_healthchecks", user.uid, "probes", newProbeId());
      const nonce = newProbeId();
      let result = { ok: false, code: "FIRESTORE_HEALTH_CHECK_FAILED" };
      let writeCompleted = false;
      try {
        await setDoc(probeRef, { nonce, createdAt: Date.now(), purpose: "cucs-health-check" });
        writeCompleted = true;
        const snapshot = await getDoc(probeRef);
        const matches = snapshot.exists() && snapshot.data().nonce === nonce;
        result = {
          ok: matches,
          code: matches ? "FIRESTORE_READ_WRITE_OK" : "FIRESTORE_READ_BACK_MISMATCH"
        };
      } catch (error) {
        result = {
          ok: false,
          code: error?.code === "permission-denied" ? "FIRESTORE_PERMISSION_DENIED" : "FIRESTORE_HEALTH_CHECK_FAILED",
          message: String(error?.message || "Falha no teste do Firestore.")
        };
      }
      if (writeCompleted) {
        try {
          await deleteDoc(probeRef);
        } catch (error) {
          return {
            ok: false,
            code: "FIRESTORE_PROBE_CLEANUP_FAILED",
            message: String(error?.message || "Não foi possível remover o documento temporário.")
          };
        }
      }
      return result;
    }
  };
}

// Testa permissões privadas e de household na sessão atual.
// A verificação cruzada entre duas sessões reais também é exigida antes da aprovação.
export function createFirestoreAuthorizationProbe(database = db) {
  return async user => {
    if (!database || !user?.uid) {
      return { ok: false, code: "FIRESTORE_OR_USER_UNAVAILABLE" };
    }

    const probeId = newProbeId();
    const ownRef = doc(database, "users", user.uid, "cucs_probes", probeId);
    const foreignRef = doc(database, "users", "__cucs_forbidden_probe__", "cucs_probes", "denied-read");
    const sharedRef = doc(database, "shared", REQUIRED_HOUSEHOLD_ID, "_cucs_probes", user.uid + "-" + probeId);
    const foreignHouseholdRef = doc(database, "shared", "__cucs_forbidden_household__", "_cucs_probes", "denied-read");

    let ownWriteCompleted = false;
    let sharedWriteCompleted = false;
    let allowedCase = false;
    let deniedCase = false;
    let sharedAllowedCase = false;
    let householdDeniedCase = false;
    let errorResult = null;
    let failedStage = "private_write";

    try {
      const nonce = newProbeId();
      await setDoc(ownRef, { nonce, purpose: "cucs-authorization-probe" });
      ownWriteCompleted = true;
      failedStage = "private_read";
      const ownSnapshot = await getDoc(ownRef);
      allowedCase = ownSnapshot.exists() && ownSnapshot.data().nonce === nonce;

      failedStage = "private_denied_read";
      try {
        await getDoc(foreignRef);
        deniedCase = false;
      } catch (error) {
        deniedCase = error?.code === "permission-denied";
      }

      failedStage = "shared_write";
      await setDoc(sharedRef, { nonce, createdBy: user.uid, purpose: "cucs-household-authorization-probe" });
      sharedWriteCompleted = true;
      failedStage = "shared_read";
      const sharedSnapshot = await getDoc(sharedRef);
      sharedAllowedCase = sharedSnapshot.exists() && sharedSnapshot.data().nonce === nonce;

      failedStage = "foreign_household_denied_read";
      try {
        await getDoc(foreignHouseholdRef);
        householdDeniedCase = false;
      } catch (error) {
        householdDeniedCase = error?.code === "permission-denied";
      }
    } catch (error) {
      errorResult = {
        ok: false,
        code: error?.code === "permission-denied" ? "FIRESTORE_AUTHZ_PERMISSION_DENIED" : "FIRESTORE_AUTHZ_PROBE_FAILED",
        failedStage
      };
    }

    const cleanupErrors = [];
    if (ownWriteCompleted) {
      try { await deleteDoc(ownRef); }
      catch (error) { cleanupErrors.push(String(error?.message || "Falha ao remover probe privado.")); }
    }
    if (sharedWriteCompleted) {
      try { await deleteDoc(sharedRef); }
      catch (error) { cleanupErrors.push(String(error?.message || "Falha ao remover probe compartilhado.")); }
    }

    if (cleanupErrors.length) {
      return {
        ok: false, allowedCase, deniedCase, sharedAllowedCase, householdDeniedCase,
        code: "FIRESTORE_AUTHZ_PROBE_CLEANUP_FAILED",
        failedStage: "cleanup",
        cleanupErrorCount: cleanupErrors.length
      };
    }
    if (errorResult) {
      return { ...errorResult, allowedCase, deniedCase, sharedAllowedCase, householdDeniedCase };
    }

    const ok = allowedCase && deniedCase && sharedAllowedCase && householdDeniedCase;
    return {
      ok,
      allowedCase,
      deniedCase,
      sharedAllowedCase,
      householdDeniedCase,
      code: ok ? "FIRESTORE_AUTHZ_PRIVATE_AND_HOUSEHOLD_OK" : "FIRESTORE_AUTHZ_TEST_INCOMPLETE",
      failedStage: ok ? null : "one_or_more_assertions_false"
    };
  };
}
