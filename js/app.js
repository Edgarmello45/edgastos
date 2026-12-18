import {
  auth,
  configured,
  googleProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  signInWithRedirect,
  updateProfile
} from "./firebase.js?v=auth-20261218-01";

import { initializeUber } from "./modules/uber.js";
import { runCucsAudit } from "./core/cucs.mjs?v=cucs-20261218-12";
import { createFirestorePersistenceProbe, createFirestoreAuthorizationProbe, createFirestoreCrossAccountProbe } from "./firebase-firestore.js?v=cucs-20261218-12";

const REQUIRED_HOUSEHOLD_ID = "edgastos-familia";
const REGISTRATION_DRAFT_KEY = "edgastos_registration_draft";
const login = document.getElementById("login");
const appScreen = document.getElementById("app");
const err = document.getElementById("loginError");
const loginContent = document.querySelector("#login .login-content");
const registerStepOne = document.getElementById("registerStepOne");
const registerStepTwo = document.getElementById("registerStepTwo");
const registerErrorOne = document.getElementById("registerErrorOne");
const registerErrorTwo = document.getElementById("registerErrorTwo");

const uber = initializeUber();

const byId = id => document.getElementById(id);
const clearLoginCredentials = () => {
  byId("email").value = "";
  byId("password").value = "";
};
const clearRegistrationFields = () => {
  ["registerFirstName", "registerLastName", "registerEmail", "registerEmailConfirm",
    "registerPassword", "registerPasswordConfirm"].forEach(id => {
      const field = byId(id);
      if (field) field.value = "";
    });
};
const showLoginScreen = () => {
  loginContent.hidden = false;
  registerStepOne.hidden = true;
  registerStepTwo.hidden = true;
  registerErrorOne.textContent = "";
  registerErrorTwo.textContent = "";
};
const showRegistrationStep = step => {
  loginContent.hidden = true;
  registerStepOne.hidden = step !== 1;
  registerStepTwo.hidden = step !== 2;
  registerErrorOne.textContent = "";
  registerErrorTwo.textContent = "";
};

clearLoginCredentials();

if (configured) {
  onAuthStateChanged(auth, async user => {
    let authorized = false;
    if (user) {
      try {
        const savedDraft = sessionStorage.getItem(REGISTRATION_DRAFT_KEY);
        if (savedDraft) {
          const draft = JSON.parse(savedDraft);
          const displayName = [draft.firstName, draft.lastName].filter(Boolean).join(" ").trim();
          if (displayName && user.displayName !== displayName) {
            await updateProfile(user, { displayName });
          }
          sessionStorage.removeItem(REGISTRATION_DRAFT_KEY);
        }
      } catch {
        // A falha ao atualizar o nome não impede a verificação de autorização.
      }
      clearLoginCredentials();
      try {
        const token = await user.getIdTokenResult(true);
        authorized = token.claims.edgastos_access === true
          && token.claims.edgastos_household_id === REQUIRED_HOUSEHOLD_ID;
      } catch {
        authorized = false;
      }
    } else {
      clearLoginCredentials();
      showLoginScreen();
      clearRegistrationFields();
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
      showLoginScreen();
      clearRegistrationFields();
      err.textContent = "Conta criada/autenticada, mas ainda sem autorização para acessar o EdGastos. Solicite a liberação do administrador.";
    }

    if (!user || !authorized) uber.hide();
  });
} else {
  login.style.display = "flex";
  appScreen.style.display = "none";
  err.textContent = "O Firebase ainda precisa ser configurado.";
}

const email = () => byId("email").value.trim();
const password = () => byId("password").value;

byId("loginBtn").onclick = async () => {
  err.textContent = "";
  if (!configured) {
    err.textContent = "Configure o Firebase antes de entrar.";
    return;
  }
  if (!email() || !password()) {
    err.textContent = "Informe seu e-mail e sua senha.";
    return;
  }
  try {
    await signInWithEmailAndPassword(auth, email(), password());
    clearLoginCredentials();
  } catch (e) {
    const code = typeof e?.code === "string" ? e.code : "auth/unknown";
    err.textContent = "Falha de autenticação (" + code + ").";
  }
};

byId("registerBtn").onclick = async () => {
  if (auth?.currentUser) {
    try {
      await signOut(auth);
    } catch {
      err.textContent = "Saia da conta atual antes de iniciar um novo cadastro.";
      return;
    }
  }
  clearLoginCredentials();
  clearRegistrationFields();
  err.textContent = "";
  showRegistrationStep(1);
};
byId("registerCancelOneBtn").onclick = showLoginScreen;
byId("registerBackBtn").onclick = () => showRegistrationStep(1);

byId("registerContinueBtn").onclick = () => {
  const firstName = byId("registerFirstName").value.trim();
  const lastName = byId("registerLastName").value.trim();
  const registerEmail = byId("registerEmail").value.trim().toLowerCase();
  registerErrorOne.textContent = "";

  if (!firstName || !lastName || !registerEmail) {
    registerErrorOne.textContent = "Preencha nome, sobrenome e e-mail para continuar.";
    return;
  }
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(registerEmail)) {
    registerErrorOne.textContent = "Informe um endereço de e-mail válido.";
    return;
  }
  byId("registerEmailConfirm").value = registerEmail;
  showRegistrationStep(2);
};

byId("createEmailAccountBtn").onclick = async () => {
  registerErrorTwo.textContent = "";
  if (!configured) {
    registerErrorTwo.textContent = "Configure o Firebase antes de criar a conta.";
    return;
  }
  const firstName = byId("registerFirstName").value.trim();
  const lastName = byId("registerLastName").value.trim();
  const registerEmail = byId("registerEmailConfirm").value.trim().toLowerCase();
  const newPassword = byId("registerPassword").value;
  const confirmPassword = byId("registerPasswordConfirm").value;

  if (newPassword.length < 6) {
    registerErrorTwo.textContent = "A senha precisa ter pelo menos 6 caracteres.";
    return;
  }
  if (newPassword !== confirmPassword) {
    registerErrorTwo.textContent = "As senhas não conferem.";
    return;
  }

  try {
    sessionStorage.setItem(REGISTRATION_DRAFT_KEY, JSON.stringify({ firstName, lastName }));
    const credential = await createUserWithEmailAndPassword(auth, registerEmail, newPassword);
    await updateProfile(credential.user, { displayName: [firstName, lastName].join(" ") });
    sessionStorage.removeItem(REGISTRATION_DRAFT_KEY);
    clearLoginCredentials();
    clearRegistrationFields();
    showLoginScreen();
    err.textContent = "Conta criada. O acesso aos dados do EdGastos depende da autorização do administrador.";
  } catch (e) {
    sessionStorage.removeItem(REGISTRATION_DRAFT_KEY);
    const code = typeof e?.code === "string" ? e.code : "";
    registerErrorTwo.textContent = code === "auth/email-already-in-use"
      ? "Este e-mail já possui uma conta. Volte e entre com ela."
      : "Não foi possível criar a conta. Confira os dados e tente novamente.";
  }
};

byId("registerGoogleBtn").onclick = async () => {
  registerErrorTwo.textContent = "";
  if (!configured || !googleProvider) {
    registerErrorTwo.textContent = "O acesso pelo Google não está disponível no momento.";
    return;
  }
  const firstName = byId("registerFirstName").value.trim();
  const lastName = byId("registerLastName").value.trim();
  try {
    sessionStorage.setItem(REGISTRATION_DRAFT_KEY, JSON.stringify({ firstName, lastName }));
    await signInWithRedirect(auth, googleProvider);
  } catch {
    sessionStorage.removeItem(REGISTRATION_DRAFT_KEY);
    registerErrorTwo.textContent = "Não foi possível iniciar o acesso pelo Google. Tente novamente.";
  }
};

byId("logoutBtn").onclick = async () => {
  clearLoginCredentials();
  clearRegistrationFields();
  try {
    await signOut(auth);
  } finally {
    clearLoginCredentials();
    showLoginScreen();
  }
};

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

byId("backUber").onclick = () => {
  uber.hide();
  mainParts.forEach(el => el.style.display = "");
};
