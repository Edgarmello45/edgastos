import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from "firebase/firestore";

const projectId = "demo-edgastos-cucs";
let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: { rules: fs.readFileSync("firestore.rules", "utf8") }
  });
});

after(async () => {
  await testEnv?.cleanup();
});

const auth = (uid, claims = {}) =>
  testEnv.authenticatedContext(uid, claims).firestore();
const allowed = { edgastos_access: true, edgastos_household_id: "familia-1" };

test("dados privados: somente o UID titular pode ler, criar, alterar e excluir", async () => {
  const owner = auth("owner-1", allowed);
  const other = auth("other-2", allowed);
  const noClaims = auth("blocked-3");
  const own = doc(owner, "users/owner-1/private/profile");
  const foreign = doc(other, "users/owner-1/private/profile");

  await assertSucceeds(setDoc(own, { value: "owner" }));
  await assertSucceeds(getDoc(own));
  await assertFails(getDoc(foreign));
  await assertFails(setDoc(doc(other, "users/owner-1/private/injected"), { value: "no" }));
  await assertFails(updateDoc(foreign, { value: "tampered" }));
  await assertFails(deleteDoc(foreign));
  await assertFails(setDoc(doc(noClaims, "users/blocked-3/private/profile"), { ok: true }));
  await assertFails(getDoc(doc(noClaims, "users/owner-1/private/profile")));
});

test("dados compartilhados: mesma família lê e grava; outra família e sem claims são negadas", async () => {
  const owner = auth("owner-1", allowed);
  const davi = auth("davi-2", allowed);
  const outsider = auth("outsider-3", { edgastos_access: true, edgastos_household_id: "familia-2" });
  const noClaims = auth("no-claims-4");
  const path = "shared/familia-1/financas/lancamento-1";

  await assertSucceeds(setDoc(doc(owner, path), { amount: 10 }));
  await assertSucceeds(getDoc(doc(davi, path)));
  await assertSucceeds(updateDoc(doc(davi, path), { amount: 12 }));
  await assertFails(getDoc(doc(outsider, path)));
  await assertFails(setDoc(doc(outsider, "shared/familia-1/financas/injected"), { amount: 999 }));
  await assertFails(updateDoc(doc(outsider, path), { amount: 999 }));
  await assertFails(deleteDoc(doc(outsider, path)));
  await assertFails(getDoc(doc(noClaims, path)));
  await assertFails(setDoc(doc(noClaims, "shared/familia-1/financas/no-auth"), { amount: 1 }));
});

test("jornadas Uber: família autorizada compartilha; outras famílias não leem nem gravam", async () => {
  const owner = auth("owner-1", { ...allowed, edgastos_household_id: "edgastos-familia" });
  const davi = auth("davi-2", { ...allowed, edgastos_household_id: "edgastos-familia" });
  const outsider = auth("outsider-3", { edgastos_access: true, edgastos_household_id: "familia-2" });
  const noClaims = auth("no-claims-4");
  const journey = doc(owner, "uber_jornadas/jornada-1");

  await assertSucceeds(setDoc(journey, { createdBy: "owner-1" }));
  await assertSucceeds(getDoc(doc(davi, "uber_jornadas/jornada-1")));
  await assertSucceeds(updateDoc(doc(davi, "uber_jornadas/jornada-1"), { reviewed: true }));
  await assertFails(getDoc(doc(outsider, "uber_jornadas/jornada-1")));
  await assertFails(setDoc(doc(outsider, "uber_jornadas/injected"), { createdBy: "outsider-3" }));
  await assertFails(updateDoc(doc(outsider, "uber_jornadas/jornada-1"), { reviewed: false }));
  await assertFails(deleteDoc(doc(outsider, "uber_jornadas/jornada-1")));
  await assertFails(getDoc(doc(noClaims, "uber_jornadas/jornada-1")));
  await assertFails(setDoc(doc(noClaims, "uber_jornadas/no-auth"), { createdBy: "no-claims-4" }));
});

test("probes CUCS: titular executa ciclo completo; outro UID não lê, cria, altera nem exclui", async () => {
  const owner = auth("owner-1", { edgastos_access: true });
  const davi = auth("davi-2", { edgastos_access: true });
  const own = doc(owner, "_cucs_healthchecks/owner-1/probes/check-1");
  const foreign = doc(davi, "_cucs_healthchecks/owner-1/probes/check-1");

  await assertSucceeds(setDoc(own, { ok: true }));
  await assertSucceeds(getDoc(own));
  await assertFails(getDoc(foreign));
  await assertFails(setDoc(doc(davi, "_cucs_healthchecks/owner-1/probes/injected"), { ok: true }));
  await assertFails(updateDoc(foreign, { ok: false }));
  await assertFails(deleteDoc(foreign));
  await assertSucceeds(deleteDoc(own));
  await testEnv.withSecurityRulesDisabled(async context => {
    const snapshot = await getDoc(doc(context.firestore(), "_cucs_healthchecks/owner-1/probes/check-1"));
    assert.equal(snapshot.exists(), false, "o documento temporário deve ser removido");
  });
});

test("identidade sem claims não acessa dados privados, compartilhados, Uber ou probes", async () => {
  const unauthenticated = testEnv.unauthenticatedContext().firestore();
  const noClaims = auth("no-claims-5");
  await assertFails(getDoc(doc(unauthenticated, "shared/familia-1/financas/x")));
  await assertFails(setDoc(doc(unauthenticated, "uber_jornadas/x"), { value: 1 }));
  await assertFails(getDoc(doc(noClaims, "users/no-claims-5/private/x")));
  await assertFails(setDoc(doc(noClaims, "shared/familia-1/financas/x"), { value: 1 }));
  await assertFails(setDoc(doc(noClaims, "_cucs_healthchecks/no-claims-5/probes/x"), { value: 1 }));
});
