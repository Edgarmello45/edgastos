
import {
  auth,
  configured,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "./firebase.js";

import { initializeUber } from "./modules/uber.js";
import { initializeFinance } from "./modules/finance.js";

const login = document.getElementById("login");
const appScreen = document.getElementById("app");
const err = document.getElementById("loginError");

const uber = initializeUber();
const finance = initializeFinance();
window.__edgastosStage?.("Módulo Uber inicializado; configurando autenticação e botões.");

if (configured) {
  onAuthStateChanged(auth, user => {
    login.style.display = user ? "none" : "flex";
    appScreen.style.display = user ? "block" : "none";

    if (!user) {
      uber.hide();
      finance.hide();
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

const dashboard = document.getElementById("dashboard");
document.querySelectorAll("[data-area]").forEach(button => {
  button.onclick = () => {
    const area = button.dataset.area;
    if (area === "Uber") {
      dashboard.style.display = "none";
      finance.hide();
      uber.show();
    } else {
      uber.hide();
      finance.show(area);
    }
  };
});
document.getElementById("backUber").onclick = () => {
  uber.hide();
  dashboard.style.display = "";
};

window.__edgastosMarkReady?.();
