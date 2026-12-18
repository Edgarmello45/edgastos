// CUCS — Central Unificada de Checagem e Segurança do EdGastos
// Núcleo independente de infraestrutura: valida dados locais e coordena auditorias.
// A CUCS não substitui as regras do Firebase/Firestore nem concede autorização.

export function checkLocalStorage(storage = globalThis.localStorage) {
  if (!storage) return { ok: false, code: "LOCAL_STORAGE_UNAVAILABLE" };
  const key = "__edgastos_cucs_probe__";
  try {
    storage.setItem(key, "ok");
    const ok = storage.getItem(key) === "ok";
    storage.removeItem(key);
    return { ok, code: ok ? "LOCAL_STORAGE_OK" : "LOCAL_STORAGE_READ_FAILED" };
  } catch {
    try { storage.removeItem(key); } catch {}
    return { ok: false, code: "LOCAL_STORAGE_WRITE_FAILED" };
  }
}

const validDate = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
};
const validTime = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ""));

export function validateUberJourney(record) {
  const fail = (code, message) => ({ ok: false, code, message });
  if (!record || !validDate(record.date)) return fail("INVALID_DATE", "Informe uma data válida para a jornada.");
  if (!validTime(record.start) || !validTime(record.end)) return fail("INVALID_TIME", "Informe os horários de início e término.");
  const kmStart = Number(record.kmStart);
  const kmEnd = Number(record.kmEnd);
  if (!Number.isFinite(kmStart) || !Number.isFinite(kmEnd) || kmStart < 0 || kmEnd < kmStart) {
    return fail("INVALID_ODOMETER", "Confira o odômetro inicial e final.");
  }
  const amounts = [record.uber, record.nineNine, record.particular].map(Number);
  if (amounts.some(value => !Number.isFinite(value) || value < 0)) {
    return fail("INVALID_EARNINGS", "Os ganhos devem ser valores válidos e não negativos.");
  }
  const [sh, sm] = record.start.split(":").map(Number);
  const [eh, em] = record.end.split(":").map(Number);
  let minutes = (eh * 60 + em) - (sh * 60 + sm);
  if (minutes < 0) minutes += 1440;
  if (minutes === 0) return fail("ZERO_DURATION", "A jornada precisa ter duração maior que zero.");
  return {
    ok: true,
    code: "UBER_JOURNEY_VALID",
    metrics: { km: kmEnd - kmStart, minutes, gross: amounts.reduce((sum, value) => sum + value, 0) }
  };
}

export function runCucsCheck({
  configured = false, user = null, online = true,
  localStorageAvailable = false, remotePersistenceConfigured = false,
  authorizationRulesVerified = false
} = {}) {
  const checks = [
    { id: "firebase_config", ok: Boolean(configured), level: "block", message: configured ? "Configuração Firebase presente." : "Configuração Firebase ausente." },
    { id: "authenticated_session", ok: Boolean(user && user.uid), level: "block", message: user && user.uid ? "Sessão autenticada." : "Nenhuma sessão autenticada." },
    { id: "connectivity", ok: Boolean(online), level: "warning", message: online ? "Navegador conectado." : "Sem conexão de rede detectada." },
    { id: "local_storage", ok: Boolean(localStorageAvailable), level: "warning", message: localStorageAvailable ? "Armazenamento local disponível." : "Armazenamento local indisponível." },
    { id: "remote_persistence", ok: Boolean(remotePersistenceConfigured), level: "warning", message: remotePersistenceConfigured ? "Adaptador de persistência remota declarado; teste real ainda necessário." : "Persistência remota ainda não configurada." },
    { id: "authorization_rules", ok: Boolean(authorizationRulesVerified), level: "warning", message: authorizationRulesVerified ? "Regras declaradas como verificadas; evidência de teste deve ser anexada." : "Regras de autorização ainda não verificadas." }
  ];
  const blocked = checks.some(item => item.level === "block" && !item.ok);
  const warning = checks.some(item => item.level === "warning" && !item.ok);
  return {
    status: blocked ? "blocked" : warning ? "warning" : "ok",
    checks,
    summary: blocked ? "Acesso bloqueado por pré-requisito essencial." : warning ? "Há pendências técnicas; não considerar a CUCS aprovada." : "Pré-requisitos declarados como aprovados; execute a auditoria remota para confirmar."
  };
}

export async function runCucsAudit({
  configured = false, user = null, authorized = false,
  online = typeof navigator === "undefined" || typeof navigator.onLine !== "boolean" ? true : navigator.onLine,
  storage = globalThis.localStorage, persistence = null, authorizationProbe = null, crossAccountProbe = null
} = {}) {
  const checks = [];
  const add = (id, ok, level, message, evidence = null) =>
    checks.push({ id, ok: Boolean(ok), level, message, evidence });

  add("firebase_config", configured, "block", configured ? "Configuração Firebase presente." : "Configuração Firebase ausente.");
  add("authenticated_session", Boolean(user && user.uid), "block", user && user.uid ? "Sessão autenticada." : "Nenhuma sessão autenticada.");
  add("authorized_identity", Boolean(authorized), "block", authorized ? "Identidade e grupo familiar autorizados." : "Identidade ou grupo familiar não comprovado.");
  add("connectivity", online, "warning", online ? "Conectividade detectada." : "Sem conexão de rede.");

  const local = checkLocalStorage(storage);
  add("local_storage", local.ok, "warning", local.ok ? "Leitura e gravação local verificadas." : "Falha no armazenamento local.", local.code);

  let persistenceResult = null;
  if (persistence && typeof persistence.healthCheck === "function") {
    try { persistenceResult = await persistence.healthCheck(user); }
    catch (error) {
      persistenceResult = { ok: false, code: "REMOTE_HEALTH_CHECK_FAILED", errorCode: String(error?.code || "unknown") };
    }
  }
  add(
    "remote_persistence",
    persistenceResult?.ok === true,
    "warning",
    persistenceResult?.ok === true ? "Teste isolado de leitura/gravação remota aprovado." : "Persistência remota sem evidência válida de leitura/gravação.",
    persistenceResult ? JSON.stringify(persistenceResult) : "REMOTE_HEALTH_CHECK_NOT_RUN"
  );

  let authorizationResult = null;
  if (typeof authorizationProbe === "function" && user?.uid) {
    try { authorizationResult = await authorizationProbe(user); }
    catch (error) {
      authorizationResult = { ok: false, code: "AUTHORIZATION_PROBE_FAILED", errorCode: String(error?.code || "unknown"), message: String(error?.message || "Falha no teste de autorização.") };
    }
  }
  const authorizationOk = authorizationResult?.ok === true
    && authorizationResult?.allowedCase === true
    && authorizationResult?.deniedCase === true
    && authorizationResult?.sharedAllowedCase === true
    && authorizationResult?.householdDeniedCase === true;

  const authorizationStageMessages = {
    private_write: "Não foi possível gravar o registro temporário da própria conta.",
    private_read: "O registro temporário da própria conta foi gravado, mas não pôde ser lido corretamente.",
    private_denied_read: "A proteção contra leitura de dados de outra conta não foi confirmada.",
    private_denied: "A proteção contra leitura de dados de outra conta não foi confirmada.",
    shared_write: "Não foi possível gravar o registro temporário do grupo familiar.",
    shared_read: "O registro do grupo familiar foi gravado, mas não pôde ser lido corretamente.",
    foreign_household_denied_read: "A proteção contra leitura de dados de outro grupo familiar não foi confirmada.",
    foreign_household_denied: "A proteção contra leitura de dados de outro grupo familiar não foi confirmada.",
    cleanup: "O teste terminou, mas não foi possível remover um ou mais registros temporários."
  };
  const authorizationFailures = [
    [authorizationResult?.allowedCase !== true, "acesso aos próprios dados"],
    [authorizationResult?.deniedCase !== true, "bloqueio de leitura de dados de outra conta"],
    [authorizationResult?.sharedAllowedCase !== true, "acesso aos dados do grupo familiar"],
    [authorizationResult?.householdDeniedCase !== true, "bloqueio de acesso a outro grupo familiar"]
  ].filter(([failed]) => failed).map(([, label]) => label);
  const privateDeniedCode = authorizationResult?.deniedReadCode || "NOT_REPORTED";
  const householdDeniedCode = authorizationResult?.householdDeniedReadCode || "NOT_REPORTED";
  const deniedCaseMessage = (label, code) => {
    if (code === "READ_ALLOWED_UNEXPECTEDLY") {
      return "Falha de segurança: " + label + " foi permitida pelo Firestore; revisar as regras publicadas imediatamente.";
    }
    if (code !== "NOT_REPORTED" && code !== "NOT_RUN" && code !== "permission-denied"
      && !String(code).endsWith("/permission-denied")) {
      return label + " não foi confirmada por erro técnico (Firestore: " + code + ").";
    }
    return label + " não foi confirmada.";
  };
  const denialFailures = [];
  const hasExplicitDenialEvidence = authorizationResult
    && (authorizationResult.deniedReadCode || authorizationResult.householdDeniedReadCode
      || ["private_denied_read", "private_denied", "foreign_household_denied_read", "foreign_household_denied"]
        .includes(authorizationResult.failedStage));
  if (hasExplicitDenialEvidence && authorizationResult.deniedCase !== true) {
    denialFailures.push(deniedCaseMessage("A proteção contra leitura de dados de outra conta", privateDeniedCode));
  }
  if (hasExplicitDenialEvidence && authorizationResult.householdDeniedCase !== true) {
    denialFailures.push(deniedCaseMessage("A proteção contra leitura de outro grupo familiar", householdDeniedCode));
  }
  const authorizationFailureMessage = !authorizationResult
    ? "O teste de permissões não foi executado nesta sessão."
    : denialFailures.length
      ? denialFailures.join(" ")
      : authorizationStageMessages[authorizationResult.failedStage]
        || (authorizationFailures.length
          ? "Não foi possível confirmar: " + authorizationFailures.join("; ") + "."
          : "As permissões de acesso ainda não puderam ser comprovadas.");

  add(
    "authorization_rules",
    authorizationOk,
    "warning",
    authorizationOk
      ? "Permissões dos dados pessoais e familiares verificadas nesta sessão."
      : authorizationFailureMessage,
    authorizationResult
      ? [
          authorizationResult.code || "NO_CODE",
          "stage=" + (authorizationResult.failedStage || "none"),
          "private_allowed=" + Boolean(authorizationResult.allowedCase),
          "private_denied=" + Boolean(authorizationResult.deniedCase),
          "shared_allowed=" + Boolean(authorizationResult.sharedAllowedCase),
          "household_denied=" + Boolean(authorizationResult.householdDeniedCase),
          "private_denied_read_code=" + (authorizationResult.deniedReadCode || "NOT_REPORTED"),
          "household_denied_read_code=" + (authorizationResult.householdDeniedReadCode || "NOT_REPORTED"),
          "failed_assertions=" + ((authorizationResult.failedAssertions || []).join(",") || "none"),
          "case_errors=" + (JSON.stringify(authorizationResult.caseErrors || {})),
          "cleanup_error_codes=" + ((authorizationResult.cleanupErrorCodes || []).join(",") || "none"),
          "error_code=" + (authorizationResult.errorCode || "none")
        ].join(";")
      : "AUTHORIZATION_PROBE_NOT_RUN"
  );

  let crossAccountResult = null;
  if (typeof crossAccountProbe === "function" && user?.uid && authorized) {
    try { crossAccountResult = await crossAccountProbe(user); }
    catch (error) {
      crossAccountResult = {
        ok: false, code: "CROSS_ACCOUNT_PROBE_FAILED",
        stage: "cross_account_probe", errorCode: String(error?.code || "unknown")
      };
    }
  }
  const crossAccountMessage = crossAccountResult?.ok === true
    ? "Leitura cruzada do mesmo registro comprovada em duas contas reais."
    : crossAccountResult?.stage === "awaiting_creator_confirmation"
      ? "A segunda conta leu e confirmou o registro. Saia dela e retorne à conta que iniciou o teste para concluir a confirmação."
      : crossAccountResult?.stage === "awaiting_second_account"
        ? "Desafio criado. Saia desta conta, entre com a outra conta familiar autorizada no mesmo navegador e execute a auditoria."
        : crossAccountResult?.stage === "challenge_missing"
          ? "O registro temporário do teste cruzado não foi encontrado; será necessário iniciar outro teste."
          : crossAccountResult
            ? "A validação cruzada entre duas contas falhou (" + crossAccountResult.code + ")."
            : "A validação cruzada entre as duas contas reais ainda não foi executada.";
  add(
    "cross_account_access",
    crossAccountResult?.ok === true,
    "warning",
    crossAccountMessage,
    crossAccountResult ? JSON.stringify(crossAccountResult) : "CROSS_ACCOUNT_PROBE_NOT_RUN"
  );

  const blocked = checks.some(item => item.level === "block" && !item.ok);
  const pending = checks.some(item => item.level === "warning" && !item.ok);
  return {
    status: blocked ? "blocked" : pending ? "warning" : "ok",
    approved: !blocked && !pending,
    checks,
    summary: blocked
      ? "Acesso bloqueado: identidade, sessão ou configuração essencial não comprovada."
      : pending
        ? "CUCS NÃO APROVADA: existem controles sem evidência técnica."
        : "Auditoria CUCS aprovada para os controles executados."
  };
}

export function detectDuplicateRecords(records, idField = "id") {
  if (!Array.isArray(records)) return { ok: false, code: "INVALID_RECORD_COLLECTION", duplicates: [] };
  const seen = new Set();
  const duplicates = [];
  for (const record of records) {
    const id = record && record[idField];
    if (id === undefined || id === null || String(id).trim() === "") continue;
    const key = String(id);
    if (seen.has(key)) duplicates.push(key);
    else seen.add(key);
  }
  return {
    ok: duplicates.length === 0,
    code: duplicates.length === 0 ? "NO_DUPLICATES" : "DUPLICATE_RECORD_IDS",
    duplicates: [...new Set(duplicates)]
  };
}

export function validateRecordVersion(record, currentVersion = 1, versionField = "schemaVersion") {
  const version = Number(record?.[versionField]);
  if (!Number.isInteger(currentVersion) || currentVersion < 1) return { ok: false, code: "INVALID_CURRENT_SCHEMA_VERSION" };
  if (!Number.isInteger(version) || version < 1) return { ok: false, code: "MISSING_OR_INVALID_SCHEMA_VERSION" };
  if (version > currentVersion) return { ok: false, code: "FUTURE_SCHEMA_VERSION", version, currentVersion };
  return { ok: true, code: version === currentVersion ? "SCHEMA_VERSION_CURRENT" : "SCHEMA_VERSION_OLDER", version, currentVersion };
}

export function compareMigrationCounts(sourceCount, destinationCount) {
  const valid = Number.isInteger(sourceCount) && sourceCount >= 0 &&
    Number.isInteger(destinationCount) && destinationCount >= 0;
  if (!valid) return { ok: false, code: "INVALID_MIGRATION_COUNTS" };
  return {
    ok: sourceCount === destinationCount,
    code: sourceCount === destinationCount ? "MIGRATION_COUNTS_MATCH" : "MIGRATION_COUNT_MISMATCH",
    sourceCount, destinationCount, difference: destinationCount - sourceCount
  };
}
