import test from "node:test";
import assert from "node:assert/strict";
import {
  checkLocalStorage,
  validateUberJourney,
  runCucsCheck,
  runCucsAudit,
  detectDuplicateRecords,
  validateRecordVersion,
  compareMigrationCounts
} from "../js/core/cucs.mjs";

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

test("CUCS rejeita data impossível e valores negativos", () => {
  const invalidDate = validateUberJourney({
    date: "2026-02-30", start: "08:00", end: "09:00",
    kmStart: 1, kmEnd: 2, uber: 1, nineNine: 0, particular: 0
  });
  assert.equal(invalidDate.code, "INVALID_DATE");
  const invalidGain = validateUberJourney({
    date: "2026-02-28", start: "08:00", end: "09:00",
    kmStart: 1, kmEnd: 2, uber: -1, nineNine: 0, particular: 0
  });
  assert.equal(invalidGain.code, "INVALID_EARNINGS");
});

test("CUCS calcula jornada que atravessa meia-noite", () => {
  const result = validateUberJourney({
    date: "2026-12-15", start: "23:30", end: "01:00",
    kmStart: 10, kmEnd: 25, uber: 30, nineNine: 0, particular: 0
  });
  assert.equal(result.ok, true);
  assert.equal(result.metrics.minutes, 90);
});

test("auditoria remota fica pendente sem adaptadores reais", async () => {
  const result = await runCucsAudit({
    configured: true, user: { uid: "user-1" }, authorized: true,
    storage: null
  });
  assert.equal(result.approved, false);
  assert.equal(result.status, "warning");
  assert.equal(result.checks.find(x => x.id === "remote_persistence").ok, false);
  assert.equal(result.checks.find(x => x.id === "authorization_rules").ok, false);
});

test("auditoria só aprova com evidências privadas e de household positivas e negativas", async () => {
  const map = new Map();
  const storage = { setItem:(k,v)=>map.set(k,v), getItem:k=>map.get(k), removeItem:k=>map.delete(k) };
  const result = await runCucsAudit({
    configured: true, user: { uid: "user-1" }, authorized: true, storage,
    persistence: { healthCheck: async () => ({ ok: true, code: "REMOTE_READ_WRITE_OK" }) },
    authorizationProbe: async () => ({
      ok: true, allowedCase: true, deniedCase: true,
      sharedAllowedCase: true, householdDeniedCase: true,
      code: "AUTHZ_PRIVATE_AND_HOUSEHOLD_OK"
    }),
    crossAccountProbe: async () => ({
      ok: true, code: "CROSS_ACCOUNT_TWO_SESSIONS_VERIFIED",
      creatorUid: "user-1", verifierUid: "user-2"
    })
  });
  assert.equal(result.approved, true);
  assert.equal(result.status, "ok");
});

test("auditoria não aprova se faltar prova de acesso compartilhado", async () => {
  const map = new Map();
  const storage = { setItem:(k,v)=>map.set(k,v), getItem:k=>map.get(k), removeItem:k=>map.delete(k) };
  const result = await runCucsAudit({
    configured: true, user: { uid: "user-1" }, authorized: true, storage,
    persistence: { healthCheck: async () => ({ ok: true }) },
    authorizationProbe: async () => ({ ok: true, allowedCase: true, deniedCase: true })
  });
  assert.equal(result.approved, false);
  assert.equal(result.status, "warning");
});

test("auditoria bloqueia identidade não autorizada", async () => {
  const result = await runCucsAudit({
    configured: true, user: { uid: "unknown" }, authorized: false, storage: null
  });
  assert.equal(result.status, "blocked");
  assert.equal(result.approved, false);
});

test("CUCS detecta IDs duplicados sem alterar os registros", () => {
  const records = [{ id: "a" }, { id: "b" }, { id: "a" }];
  const result = detectDuplicateRecords(records);
  assert.equal(result.ok, false);
  assert.deepEqual(result.duplicates, ["a"]);
  assert.equal(records.length, 3);
});

test("CUCS valida versão de esquema e bloqueia versões futuras", () => {
  assert.equal(validateRecordVersion({ schemaVersion: 1 }, 2).ok, true);
  assert.equal(validateRecordVersion({ schemaVersion: 3 }, 2).code, "FUTURE_SCHEMA_VERSION");
  assert.equal(validateRecordVersion({}, 2).ok, false);
});

test("CUCS compara contagens de migração e sinaliza divergência", () => {
  assert.equal(compareMigrationCounts(8, 8).ok, true);
  assert.equal(compareMigrationCounts(8, 7).code, "MIGRATION_COUNT_MISMATCH");
  assert.equal(compareMigrationCounts(-1, 0).ok, false);
});

test("diagnóstico CUCS identifica individualmente os casos de autorização pendentes", async () => {
  const map = new Map();
  const storage = { setItem:(k,v)=>map.set(k,v), getItem:k=>map.get(k), removeItem:k=>map.delete(k) };
  const result = await runCucsAudit({
    configured: true, user: { uid: "user-1" }, authorized: true, storage,
    persistence: { healthCheck: async () => ({ ok: true }) },
    authorizationProbe: async () => ({
      ok: false, allowedCase: true, deniedCase: false,
      sharedAllowedCase: true, householdDeniedCase: false,
      code: "FIRESTORE_AUTHZ_TEST_INCOMPLETE",
      failedStage: "one_or_more_assertions_false"
    })
  });
  const evidence = result.checks.find(x => x.id === "authorization_rules").evidence;
  assert.equal(result.approved, false);
  assert.match(evidence, /private_allowed=true/);
  assert.match(evidence, /private_denied=false/);
  assert.match(evidence, /shared_allowed=true/);
  assert.match(evidence, /household_denied=false/);
  assert.match(
    result.checks.find(x => x.id === "authorization_rules").message,
    /bloqueio de leitura de dados de outra conta/
  );
});

test("CUCS explica em português a etapa de gravação familiar que falhou", async () => {
  const result = await runCucsAudit({
    configured: true, user: { uid: "user-1" }, authorized: true,
    storage: null,
    persistence: { healthCheck: async () => ({ ok: true }) },
    authorizationProbe: async () => ({
      ok: false, failedStage: "shared_write",
      code: "FIRESTORE_AUTHZ_PERMISSION_DENIED"
    })
  });
  assert.match(
    result.checks.find(x => x.id === "authorization_rules").message,
    /gravar o registro temporário do grupo familiar/
  );
});


test("diagnóstico CUCS identifica quando uma leitura proibida foi inesperadamente permitida", async () => {
  const result = await runCucsAudit({
    configured: true, user: { uid: "user-1" }, authorized: true,
    storage: null,
    persistence: { healthCheck: async () => ({ ok: true }) },
    authorizationProbe: async () => ({
      ok: false, allowedCase: true, deniedCase: false,
      sharedAllowedCase: true, householdDeniedCase: false,
      deniedReadCode: "READ_ALLOWED_UNEXPECTEDLY",
      householdDeniedReadCode: "permission-denied",
      code: "FIRESTORE_AUTHZ_TEST_INCOMPLETE"
    })
  });
  const check = result.checks.find(x => x.id === "authorization_rules");
  assert.equal(result.approved, false);
  assert.match(check.message, /foi permitida pelo Firestore/);
});

test("diagnóstico CUCS expõe código técnico quando a negação não retorna permission-denied", async () => {
  const result = await runCucsAudit({
    configured: true, user: { uid: "user-1" }, authorized: true,
    storage: null,
    persistence: { healthCheck: async () => ({ ok: true }) },
    authorizationProbe: async () => ({
      ok: false, allowedCase: true, deniedCase: false,
      sharedAllowedCase: true, householdDeniedCase: false,
      deniedReadCode: "unavailable",
      householdDeniedReadCode: "failed-precondition",
      code: "FIRESTORE_AUTHZ_TEST_INCOMPLETE"
    })
  });
  const message = result.checks.find(x => x.id === "authorization_rules").message;
  assert.match(message, /Firestore: unavailable/);
  assert.match(message, /Firestore: failed-precondition/);
});


test("auditoria não aprova sem confirmação de duas sessões reais", async () => {
  const map = new Map();
  const storage = { setItem:(k,v)=>map.set(k,v), getItem:k=>map.get(k), removeItem:k=>map.delete(k) };
  const result = await runCucsAudit({
    configured: true, user: { uid: "user-1" }, authorized: true, storage,
    persistence: { healthCheck: async () => ({ ok: true }) },
    authorizationProbe: async () => ({
      ok: true, allowedCase: true, deniedCase: true,
      sharedAllowedCase: true, householdDeniedCase: true
    }),
    crossAccountProbe: async () => ({
      ok: false, code: "CROSS_ACCOUNT_CHALLENGE_CREATED",
      stage: "awaiting_second_account"
    })
  });
  assert.equal(result.approved, false);
  assert.equal(result.status, "warning");
  const check = result.checks.find(x => x.id === "cross_account_access");
  assert.equal(check.ok, false);
  assert.match(check.message, /Saia desta conta/);
});
