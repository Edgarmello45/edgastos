import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { auth, configured } from "./firebase.js";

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

// Testa escrita/leitura na área privada do próprio usuário e confirma que
// a leitura da área de outro UID é negada pelas regras publicadas.
export function createFirestoreAuthorizationProbe(database = db) {
  return async user => {
    if (!database || !user?.uid) {
      return { ok: false, code: "FIRESTORE_OR_USER_UNAVAILABLE" };
    }
    const ownRef = doc(database, "users", user.uid, "cucs_probes", newProbeId());
    const foreignRef = doc(database, "users", "__cucs_forbidden_probe__", "cucs_probes", "denied-read");
    let ownWriteCompleted = false;
    let allowedCase = false;
    let deniedCase = false;
    let errorResult = null;
    try {
      const nonce = newProbeId();
      await setDoc(ownRef, { nonce, purpose: "cucs-authorization-probe" });
      ownWriteCompleted = true;
      const ownSnapshot = await getDoc(ownRef);
      allowedCase = ownSnapshot.exists() && ownSnapshot.data().nonce === nonce;
      try {
        await getDoc(foreignRef);
        deniedCase = false;
      } catch (error) {
        deniedCase = error?.code === "permission-denied";
      }
    } catch (error) {
      errorResult = {
        ok: false,
        code: error?.code === "permission-denied" ? "FIRESTORE_AUTHZ_PERMISSION_DENIED" : "FIRESTORE_AUTHZ_PROBE_FAILED",
        message: String(error?.message || "Falha no teste das regras.")
      };
    }
    if (ownWriteCompleted) {
      try {
        await deleteDoc(ownRef);
      } catch (error) {
        return {
          ok: false, allowedCase, deniedCase,
          code: "FIRESTORE_AUTHZ_PROBE_CLEANUP_FAILED",
          message: String(error?.message || "Não foi possível remover o documento temporário.")
        };
      }
    }
    if (errorResult) return { ...errorResult, allowedCase, deniedCase };
    return {
      ok: allowedCase && deniedCase,
      allowedCase,
      deniedCase,
      code: allowedCase && deniedCase ? "FIRESTORE_AUTHZ_ALLOW_DENY_OK" : "FIRESTORE_AUTHZ_TEST_INCOMPLETE"
    };
  };
}
