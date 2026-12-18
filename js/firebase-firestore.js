import { getFirestore, doc, setDoc, getDoc, updateDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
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


// Validação cruzada em duas sessões reais no mesmo navegador/dispositivo.
// Fluxo: conta A cria o desafio; conta B lê o mesmo documento e confirma;
// conta A retorna, verifica a confirmação de B e remove o documento temporário.
const CROSS_ACCOUNT_STORAGE_KEY = "edgastos_cucs_cross_account_v1";
const CROSS_ACCOUNT_TTL_MS = 30 * 60 * 1000;

export function createFirestoreCrossAccountProbe(database = db, storage = globalThis.localStorage) {
  return async user => {
    if (!database || !user?.uid || !storage) {
      return { ok: false, code: "CROSS_ACCOUNT_PREREQUISITE_MISSING", stage: "prerequisite" };
    }

    let state = null;
    try {
      const raw = storage.getItem(CROSS_ACCOUNT_STORAGE_KEY);
      state = raw ? JSON.parse(raw) : null;
    } catch {
      return { ok: false, code: "CROSS_ACCOUNT_LOCAL_STATE_INVALID", stage: "local_state" };
    }

    if (state?.status === "passed"
      && Date.now() - Number(state.verifiedAt || 0) < CROSS_ACCOUNT_TTL_MS
      && (user.uid === state.creatorUid || user.uid === state.verifierUid)) {
      return {
        ok: true, code: "CROSS_ACCOUNT_TWO_SESSIONS_VERIFIED",
        creatorUid: state.creatorUid, verifierUid: state.verifierUid
      };
    }

    if (state?.status === "pending" && state.challengeId && state.creatorUid && state.nonce
      && Date.now() - Number(state.createdAt || 0) < CROSS_ACCOUNT_TTL_MS) {
      const ref = doc(database, "shared", REQUIRED_HOUSEHOLD_ID, "_cucs_cross_account", state.challengeId);
      try {
        const snapshot = await getDoc(ref);
        if (!snapshot.exists()) {
          storage.removeItem(CROSS_ACCOUNT_STORAGE_KEY);
          return { ok: false, code: "CROSS_ACCOUNT_CHALLENGE_MISSING", stage: "challenge_missing" };
        }
        const data = snapshot.data();
        if (data.nonce !== state.nonce || data.createdBy !== state.creatorUid) {
          return { ok: false, code: "CROSS_ACCOUNT_CHALLENGE_MISMATCH", stage: "challenge_integrity" };
        }

        if (user.uid === state.creatorUid) {
          if (data.acknowledgedBy && data.acknowledgedBy !== user.uid
            && data.acknowledgementNonce === state.nonce) {
            await deleteDoc(ref);
            storage.setItem(CROSS_ACCOUNT_STORAGE_KEY, JSON.stringify({
              status: "passed", creatorUid: state.creatorUid,
              verifierUid: data.acknowledgedBy, verifiedAt: Date.now()
            }));
            return {
              ok: true, code: "CROSS_ACCOUNT_TWO_SESSIONS_VERIFIED",
              creatorUid: state.creatorUid, verifierUid: data.acknowledgedBy
            };
          }
          return {
            ok: false, code: "CROSS_ACCOUNT_WAITING_FOR_SECOND_ACCOUNT",
            stage: "awaiting_second_account", creatorUid: state.creatorUid
          };
        }

        if (data.acknowledgedBy && data.acknowledgedBy !== user.uid) {
          return { ok: false, code: "CROSS_ACCOUNT_ALREADY_ACKNOWLEDGED", stage: "already_acknowledged" };
        }
        await updateDoc(ref, {
          acknowledgedBy: user.uid,
          acknowledgementNonce: state.nonce,
          acknowledgedAt: Date.now()
        });
        return {
          ok: false, code: "CROSS_ACCOUNT_SECOND_ACCOUNT_CONFIRMED",
          stage: "awaiting_creator_confirmation",
          creatorUid: state.creatorUid, verifierUid: user.uid
        };
      } catch (error) {
        return {
          ok: false,
          code: isFirestorePermissionDenied(error) ? "CROSS_ACCOUNT_PERMISSION_DENIED" : "CROSS_ACCOUNT_CHECK_FAILED",
          stage: "cross_account_read_or_write",
          errorCode: errorCode(error)
        };
      }
    }

    if (state?.status === "pending" && state.challengeId
      && Date.now() - Number(state.createdAt || 0) >= CROSS_ACCOUNT_TTL_MS) {
      try {
        await deleteDoc(doc(database, "shared", REQUIRED_HOUSEHOLD_ID, "_cucs_cross_account", state.challengeId));
        storage.removeItem(CROSS_ACCOUNT_STORAGE_KEY);
      } catch (error) {
        return {
          ok: false, code: "CROSS_ACCOUNT_EXPIRED_CHALLENGE_CLEANUP_FAILED",
          stage: "expired_challenge_cleanup", errorCode: errorCode(error)
        };
      }
    }

    const challengeId = newProbeId();
    const nonce = newProbeId();
    const ref = doc(database, "shared", REQUIRED_HOUSEHOLD_ID, "_cucs_cross_account", challengeId);
    try {
      await setDoc(ref, {
        nonce, createdBy: user.uid, createdAt: Date.now(),
        purpose: "cucs-real-two-account-verification"
      });
      storage.setItem(CROSS_ACCOUNT_STORAGE_KEY, JSON.stringify({
        status: "pending", challengeId, creatorUid: user.uid, nonce,
        createdAt: Date.now()
      }));
      return {
        ok: false, code: "CROSS_ACCOUNT_CHALLENGE_CREATED",
        stage: "awaiting_second_account", creatorUid: user.uid
      };
    } catch (error) {
      return {
        ok: false,
        code: isFirestorePermissionDenied(error) ? "CROSS_ACCOUNT_PERMISSION_DENIED" : "CROSS_ACCOUNT_CHALLENGE_CREATE_FAILED",
        stage: "challenge_create", errorCode: errorCode(error)
      };
    }
  };
}
