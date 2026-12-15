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

const splash = document.getElementById("splash");
const login = document.getElementById("login");
const appScreen = document.getElementById("app");
const err = document.getElementById("loginError");

const uber = initializeUber();
const finance = initializeFinance();
window.__edgastosStage?.("Módulos carregados; preparando a abertura e a autenticação.");

login.style.display = "none";
appScreen.style.display = "none";

let splashFinished = false;
let authResolved = false;
let currentUser = null;

function showCorrectScreen() {
  if (!splashFinished) return;
  login.style.display = currentUser ? "none" : "flex";
  appScreen.style.display = currentUser ? "block" : "none";
  if (!currentUser) {
    uber.hide();
    finance.hide();
  }
}

function finishSplash() {
  if (splashFinished) return;
  splashFinished = true;
  if (splash) {
    splash.classList.add("is-leaving");
    window.setTimeout(() => {
      splash.hidden = true;
      showCorrectScreen();
    }, 420);
  } else {
    showCorrectScreen();
  }
}

if (configured) {
  onAuthStateChanged(auth, user => {
    authResolved = true;
    currentUser = user;
    showCorrectScreen();
  });

  // Duração normal da abertura; limite de segurança caso a sessão demore a responder.
  window.setTimeout(() => {
    if (!authResolved && err) {
      err.textContent = "A conexão está demorando. Você pode tentar entrar novamente.";
    }
    finishSplash();
  }, 2800);
  window.setTimeout(() => {
    if (!authResolved) {
      currentUser = null;
      finishSplash();
    }
  }, 5500);
} else {
  window.setTimeout(() => {
    err.textContent = "O Firebase ainda precisa ser configurado.";
    finishSplash();
  }, 2300);
}

const email = () => document.getElementById("email").value.trim();
const password = () => document.getElementById("password").value;

const passwordInput = document.getElementById("password");
const togglePassword = document.getElementById("togglePassword");
togglePassword?.addEventListener("click", () => {
  const reveal = passwordInput.type === "password";
  passwordInput.type = reveal ? "text" : "password";
  togglePassword.setAttribute("aria-pressed", String(reveal));
  togglePassword.setAttribute("aria-label", reveal ? "Ocultar senha" : "Mostrar senha");
});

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
