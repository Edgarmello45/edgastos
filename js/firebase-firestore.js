import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { auth, configured } from "./firebase.js";
import { isFirestorePermissionDenied } from "./core/firestore-errors.mjs";

const REQUIRED_HOUSEHOLD_ID = "edgastos-familia";
export const db = configured && auth ? getFirestore(auth.app) : null;

function newProbeId() {
  return globalThis.crypto?.randomUUID?.()
    || ("probe-" + Math.random().toString(36).slice(2) + "-" + Date.now());
}

function errorCode(error) {
  return String(error?.code || "unknown");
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
          code: isFirestorePermissionDenied(error) ? "FIRESTORE_PERMISSION_DENIED" : "FIRESTORE_HEALTH_CHECK_FAILED",
          errorCode: errorCode(error),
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
            errorCode: errorCode(error),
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
    let deniedReadCode = "NOT_RUN";
    let householdDeniedReadCode = "NOT_RUN";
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
        deniedReadCode = "READ_ALLOWED_UNEXPECTEDLY";
        deniedCase = false;
      } catch (error) {
        deniedReadCode = errorCode(error);
        deniedCase = isFirestorePermissionDenied(error);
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
        householdDeniedReadCode = "READ_ALLOWED_UNEXPECTEDLY";
        householdDeniedCase = false;
      } catch (error) {
        householdDeniedReadCode = errorCode(error);
        householdDeniedCase = isFirestorePermissionDenied(error);
      }
    } catch (error) {
      errorResult = {
        ok: false,
        code: isFirestorePermissionDenied(error) ? "FIRESTORE_AUTHZ_PERMISSION_DENIED" : "FIRESTORE_AUTHZ_PROBE_FAILED",
        errorCode: errorCode(error),
        failedStage
      };
    }

    const cleanupErrors = [];
    if (ownWriteCompleted) {
      try { await deleteDoc(ownRef); }
      catch (error) { cleanupErrors.push(errorCode(error)); }
    }
    if (sharedWriteCompleted) {
      try { await deleteDoc(sharedRef); }
      catch (error) { cleanupErrors.push(errorCode(error)); }
    }

    if (cleanupErrors.length) {
      return {
        ok: false, allowedCase, deniedCase, sharedAllowedCase, householdDeniedCase,
        deniedReadCode, householdDeniedReadCode,
        code: "FIRESTORE_AUTHZ_PROBE_CLEANUP_FAILED",
        failedStage: "cleanup",
        cleanupErrorCount: cleanupErrors.length,
        cleanupErrorCodes: cleanupErrors
      };
    }
    if (errorResult) {
      return {
        ...errorResult, allowedCase, deniedCase, sharedAllowedCase, householdDeniedCase,
        deniedReadCode, householdDeniedReadCode
      };
    }

    const failedAssertions = [];
    if (!allowedCase) failedAssertions.push("private_allowed");
    if (!deniedCase) failedAssertions.push("private_denied");
    if (!sharedAllowedCase) failedAssertions.push("shared_allowed");
    if (!householdDeniedCase) failedAssertions.push("household_denied");
    const ok = failedAssertions.length === 0;
    return {
      ok,
      allowedCase,
      deniedCase,
      sharedAllowedCase,
      householdDeniedCase,
      deniedReadCode,
      householdDeniedReadCode,
      failedAssertions,
      code: ok ? "FIRESTORE_AUTHZ_PRIVATE_AND_HOUSEHOLD_OK" : "FIRESTORE_AUTHZ_TEST_INCOMPLETE",
      failedStage: ok ? null : "one_or_more_assertions_false"
    };
  };
}
