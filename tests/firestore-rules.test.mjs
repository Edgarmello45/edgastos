import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc } from "firebase/firestore";

const projectId = "demo-edgastos-cucs";
let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules: fs.readFileSync("firestore.rules", "utf8")
    }
  });
});

after(async () => {
  await testEnv?.cleanup();
});

test("somente identidade autorizada acessa seus próprios dados", async () => {
  const owner = testEnv.authenticatedContext("owner-1", {
    edgastos_access: true,
    edgastos_household_id: "familia-1"
  }).firestore();
  const other = testEnv.authenticatedContext("other-2", {
    edgastos_access: true,
    edgastos_household_id: "familia-1"
  }).firestore();
  const unauthorized = testEnv.authenticatedContext("blocked-3").firestore();

  await assertSucceeds(setDoc(doc(owner, "users/owner-1/private/profile"), { ok: true }));
  await assertFails(getDoc(doc(owner, "users/other-2/private/profile")));
  await assertFails(setDoc(doc(unauthorized, "users/blocked-3/private/profile"), { ok: true }));
  await assertFails(getDoc(doc(other, "users/owner-1/private/profile")));
});

test("contas autorizadas com a mesma household claim compartilham dados", async () => {
  const owner = testEnv.authenticatedContext("owner-1", {
    edgastos_access: true,
    edgastos_household_id: "familia-1"
  }).firestore();
  const davi = testEnv.authenticatedContext("davi-2", {
    edgastos_access: true,
    edgastos_household_id: "familia-1"
  }).firestore();
  const outsider = testEnv.authenticatedContext("outsider-3", {
    edgastos_access: true,
    edgastos_household_id: "familia-2"
  }).firestore();

  await assertSucceeds(setDoc(doc(owner, "shared/familia-1/financas/lancamento-1"), { amount: 10 }));
  await assertSucceeds(getDoc(doc(davi, "shared/familia-1/financas/lancamento-1")));
  await assertFails(getDoc(doc(outsider, "shared/familia-1/financas/lancamento-1")));
});

test("jornadas Uber são compartilhadas somente com contas autorizadas", async () => {
  const owner = testEnv.authenticatedContext("owner-1", { edgastos_access: true, edgastos_household_id: "edgastos-familia" }).firestore();
  const davi = testEnv.authenticatedContext("davi-2", { edgastos_access: true, edgastos_household_id: "edgastos-familia" }).firestore();
  const outsider = testEnv.authenticatedContext("outsider-3", { edgastos_access: true, edgastos_household_id: "familia-2" }).firestore();

  await assertSucceeds(setDoc(doc(owner, "uber_jornadas/jornada-1"), { createdBy: "owner-1" }));
  await assertSucceeds(getDoc(doc(davi, "uber_jornadas/jornada-1")));
  await assertFails(getDoc(doc(outsider, "uber_jornadas/jornada-1")));
});

test("probes CUCS permitem somente o UID dono e bloqueiam UID alheio", async () => {
  const owner = testEnv.authenticatedContext("owner-1", { edgastos_access: true }).firestore();
  const davi = testEnv.authenticatedContext("davi-2", { edgastos_access: true }).firestore();

  await assertSucceeds(setDoc(doc(owner, "_cucs_healthchecks/owner-1/probes/check-1"), { ok: true }));
  await assertFails(getDoc(doc(davi, "_cucs_healthchecks/owner-1/probes/check-1")));
});
