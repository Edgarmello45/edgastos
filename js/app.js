import {
  auth,
  configured,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "./firebase.js";

import { initializeUber } from "./modules/uber.js";
import { runCucsAudit } from "./core/cucs.mjs?v=cucs-20261218-12";
import { createFirestorePersistenceProbe, createFirestoreAuthorizationProbe, createFirestoreCrossAccountProbe } from "./firebase-firestore.js?v=cucs-20261218-12";

const REQUIRED_HOUSEHOLD_ID = "edgastos-familia";
const login = document.getElementById("login");
const appScreen = document.getElementById("app");
const err = document.getElementById("loginError");

const uber = initializeUber();

if (configured) {
  onAuthStateChanged(auth, async user => {
    let authorized = false;
    if (user) {
      try {
        const token = await user.getIdTokenResult(true);
        authorized = token.claims.edgastos_access === true
          && token.claims.edgastos_household_id === REQUIRED_HOUSEHOLD_ID;
      } catch {
        authorized = false;
      }
    }

    const report = await runCucsAudit({
      configured,
      user,
      authorized,
      online: typeof navigator === "undefined" ? true : navigator.onLine,
      storage: typeof localStorage === "undefined" ? null : localStorage,
      persistence: authorized ? createFirestorePersistenceProbe() : null,
      authorizationProbe: authorized ? createFirestoreAuthorizationProbe() : null,
      crossAccountProbe: authorized ? createFirestoreCrossAccountProbe() : null
    });

    const canEnter = Boolean(user && authorized);
    login.style.display = canEnter ? "none" : "flex";
    appScreen.style.display = canEnter ? "block" : "none";

    const status = document.getElementById("cucsStatus");
    if (status && user) {
      const pending = report.checks.filter(check => !check.ok);
      const details = pending.map(check => check.message).filter(Boolean).join(" ");
      const authorizationCheck = report.checks.find(check => check.id === "authorization_rules");
      const technicalEvidence = authorizationCheck?.evidence
        ? " Diagnóstico técnico: " + authorizationCheck.evidence
        : "";
      status.textContent = report.approved
        ? "CUCS: APROVADA — controles de segurança verificados."
        : "CUCS: " + report.summary
          + (details ? " O que precisa de atenção: " + details : "")
          + technicalEvidence;
      status.className = "cucs-status " + report.status;
    }

    if (user && !authorized) {
      err.textContent = "Esta conta não possui as autorizações necessárias para acessar o EdGastos. Solicite a liberação do administrador.";
    }

    if (!user || !authorized) uber.hide();
  });
} else {
  login.style.display = "flex";
  appScreen.style.display = "none";
  err.textContent = "O Firebase ainda precisa ser configurado.";
}

const email = () => document.getElementById("email").value.trim();
const password = () => document.getElementById("password").value;

document.getElementById("loginBtn").onclick = async () => {
  err.textContent = "";

  if (!configured) {
    err.textContent = "Configure o Firebase antes de entrar.";
    return;
  }

  try {
    await signInWithEmailAndPassword(auth, email(), password());
  } catch (e) {
    const code = typeof e?.code === "string" ? e.code : "auth/unknown";
    err.textContent = "Falha de autenticação (" + code + ").";
  }
};

document.getElementById("registerBtn").onclick = async () => {
  err.textContent = "";

  if (!configured) {
    err.textContent = "Configure o Firebase antes de criar a conta.";
    return;
  }

  if (password().length < 6) {
    err.textContent = "A senha precisa ter pelo menos 6 caracteres.";
    return;
  }

  try {
    await createUserWithEmailAndPassword(auth, email(), password());
    err.textContent = "Conta criada. O acesso ao aplicativo depende da autorização do administrador.";
  } catch (e) {
    err.textContent = "Não foi possível criar a conta. Verifique o e-mail e tente novamente.";
  }
};

document.getElementById("logoutBtn").onclick = () => signOut(auth);

const mainParts = document.querySelectorAll(
  "#app .wrap > .summary, #app .wrap > .section-title, #app .wrap > .tiles, #app .wrap > .foot"
);

document.querySelectorAll("[data-area]").forEach(button => {
  button.onclick = () => {
    if (button.dataset.area === "Uber") {
      mainParts.forEach(el => el.style.display = "none");
      uber.show();
    } else {
      alert("A área " + button.dataset.area + " será configurada em breve.");
    }
  };
});

document.getElementById("backUber").onclick = () => {
  uber.hide();
  mainParts.forEach(el => el.style.display = "");
};
