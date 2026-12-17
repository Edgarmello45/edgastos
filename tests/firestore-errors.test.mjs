import test from "node:test";
import assert from "node:assert/strict";
import { isFirestorePermissionDenied } from "../js/core/firestore-errors.mjs";

test("reconhece negação Firestore sem prefixo", () => {
  assert.equal(isFirestorePermissionDenied({ code: "permission-denied" }), true);
});

test("reconhece negação Firestore com prefixo do serviço", () => {
  assert.equal(isFirestorePermissionDenied({ code: "firestore/permission-denied" }), true);
});

test("não confunde outros erros com negação de permissão", () => {
  assert.equal(isFirestorePermissionDenied({ code: "unavailable" }), false);
  assert.equal(isFirestorePermissionDenied({ code: "unauthenticated" }), false);
  assert.equal(isFirestorePermissionDenied(null), false);
});
