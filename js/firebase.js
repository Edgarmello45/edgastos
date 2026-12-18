import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  GoogleAuthProvider,
  signInWithRedirect,
  sendPasswordResetEmail,
  updateProfile
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

export const firebaseConfig = {
  apiKey: "AIzaSyArVUSDoykJWeHN5J9qhbFMawLomAWLJdA",
  authDomain: "edgastos-cd138.firebaseapp.com",
  projectId: "edgastos-cd138",
  storageBucket: "edgastos-cd138.firebasestorage.app",
  messagingSenderId: "472023166514",
  appId: "1:472023166514:web:944fc7e8a0562d4f5e162b"
};

export const configured = Object.values(firebaseConfig).every(
  value => value && !String(value).includes("COLE_AQUI")
);

export let auth = null;
export let googleProvider = null;

if (configured) {
  const firebaseApp = initializeApp(firebaseConfig);
  auth = getAuth(firebaseApp);
  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({
    prompt: "select_account"
  });
}

export {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  signInWithRedirect,
  sendPasswordResetEmail,
  updateProfile
};

