import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  GoogleAuthProvider,
  signInWithRedirect,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getFirestore,
  query,
  where,
  runTransaction,
  collection,
  query,
  where,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDoc,
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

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
export let db = null;

if (configured) {
  const firebaseApp = initializeApp(firebaseConfig);
  auth = getAuth(firebaseApp);
  db = getFirestore(firebaseApp);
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
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  runTransaction,
  getDocs,
  getDoc,
  doc,
  setDoc,
  serverTimestamp
};
