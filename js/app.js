
import {
  auth,
  configured,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "./firebase.js";

import { initializeUber } from "./modules/uber.js";
import { runCucsCheck, checkLocalStorage } from "./core/cucs.mjs";

const login = document.getElementById("login");
const appScreen = document.getElementById("app");
const err = document.getElementById("loginError");

const uber = initializeUber();

if (configured) {
  onAuthStateChanged(auth, user => {
    const report = runCucsCheck({
      configured,
      user,
      online: typeof navigator === "undefined" ? true : navigator.onLine,
      localStorageAvailable: checkLocalStorage().ok,
      remotePersistenceConfigured: false,
      authorizationRulesVerified: false
    });

    login.style.display = user ? "none" : "flex";
    appScreen.style.display = user ? "block" : "none";

    const status = document.getElementById("cucsStatus");
    if (status && user) {
      status.textContent = "CUCS: " + report.summary + " Persistência remota e regras de acesso ainda pendentes.";
      status.className = "cucs-status " + report.status;
    }

    if (!user) {
      uber.hide();
    }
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
    err.textContent = "Não foi possível entrar. Confira o e-mail e a senha.";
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
