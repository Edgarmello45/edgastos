import test, { after } from "node:test";
import assert from "node:assert/strict";
import { initializeApp, deleteApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  connectAuthEmulator,
  signInWithEmailAndPassword,
  signOut
} from "firebase/auth";

// Identidade descartável criada somente no Auth Emulator.
// Nenhuma conta, senha ou dado de produção é utilizado.
const app = initializeApp({
  apiKey: "demo-api-key",
  authDomain: "demo-edgastos-cucs.firebaseapp.com",
  projectId: "demo-edgastos-cucs",
  appId: "demo-app-id"
}, "cucs-auth-test");
const auth = getAuth(app);
connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });

after(async () => {
  await signOut(auth).catch(() => {});
  await deleteApp(app);
});

test("identidade de teste é criada, autentica, encerra sessão e é removida no emulador", async () => {
  const email = `cucs-test-${Date.now()}@example.invalid`;
  const password = "Cucs-Emulator-Only-2026!";
  let credential;

  try {
    credential = await createUserWithEmailAndPassword(auth, email, password);
    assert.ok(credential.user.uid);
    assert.equal(credential.user.email, email);

    await signOut(auth);
    assert.equal(auth.currentUser, null);

    const signedIn = await signInWithEmailAndPassword(auth, email, password);
    assert.equal(signedIn.user.uid, credential.user.uid);
    assert.equal(signedIn.user.email, email);
  } finally {
    if (auth.currentUser) await deleteUser(auth.currentUser).catch(() => {});
  }
});
