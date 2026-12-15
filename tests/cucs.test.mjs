import test from "node:test";
import assert from "node:assert/strict";
import { checkLocalStorage, validateUberJourney, runCucsCheck } from "../js/core/cucs.mjs";

test("CUCS bloqueia sem configuração e sessão", () => {
  const result = runCucsCheck({ configured: false, user: null });
  assert.equal(result.status, "blocked");
});

test("CUCS sinaliza pendências de persistência e regras remotas", () => {
  const result = runCucsCheck({
    configured: true, user: { uid: "user-1" }, online: true,
    localStorageAvailable: true, remotePersistenceConfigured: false,
    authorizationRulesVerified: false
  });
  assert.equal(result.status, "warning");
  assert.equal(result.checks.find(x => x.id === "remote_persistence").ok, false);
});

test("CUCS valida jornada e calcula distância, tempo e ganhos", () => {
  const result = validateUberJourney({
    date: "2026-12-15", start: "08:00", end: "17:30",
    kmStart: 1200, kmEnd: 1320, uber: 250, nineNine: 30, particular: 20
  });
  assert.equal(result.ok, true);
  assert.equal(result.metrics.km, 120);
  assert.equal(result.metrics.minutes, 570);
  assert.equal(result.metrics.gross, 300);
});

test("CUCS rejeita odômetro final menor que inicial", () => {
  const result = validateUberJourney({
    date: "2026-12-15", start: "08:00", end: "09:00",
    kmStart: 100, kmEnd: 90, uber: 10, nineNine: 0, particular: 0
  });
  assert.equal(result.ok, false);
  assert.equal(result.code, "INVALID_ODOMETER");
});

test("CUCS verifica disponibilidade do armazenamento", () => {
  const map = new Map();
  const storage = { setItem:(k,v)=>map.set(k,v), getItem:k=>map.get(k), removeItem:k=>map.delete(k) };
  assert.equal(checkLocalStorage(storage).ok, true);
});
