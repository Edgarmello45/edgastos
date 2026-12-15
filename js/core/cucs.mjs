// CUCS — Central Unificada de Checagem do EdGastos
// Camada inicial: configuração, sessão, conectividade, armazenamento local e integridade dos lançamentos.
// A CUCS não substitui regras de segurança do Firebase nem confirma persistência remota.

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

export function validateUberJourney(record) {
  const fail = (code, message) => ({ ok: false, code, message });
  if (!record || !/^\d{4}-\d{2}-\d{2}$/.test(String(record.date || ""))) {
    return fail("INVALID_DATE", "Informe uma data válida para a jornada.");
  }
  const validTime = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ""));
  if (!validTime(record.start) || !validTime(record.end)) {
    return fail("INVALID_TIME", "Informe os horários de início e término.");
  }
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
    metrics: {
      km: kmEnd - kmStart,
      minutes,
      gross: amounts.reduce((sum, value) => sum + value, 0)
    }
  };
}

export function runCucsCheck({
  configured = false,
  user = null,
  online = true,
  localStorageAvailable = false,
  remotePersistenceConfigured = false,
  authorizationRulesVerified = false
} = {}) {
  const checks = [
    { id: "firebase_config", ok: Boolean(configured), level: "block", message: configured ? "Configuração Firebase presente." : "Configuração Firebase ausente." },
    { id: "authenticated_session", ok: Boolean(user && user.uid), level: "block", message: user && user.uid ? "Sessão autenticada." : "Nenhuma sessão autenticada." },
    { id: "connectivity", ok: Boolean(online), level: "warning", message: online ? "Navegador conectado." : "Sem conexão de rede detectada." },
    { id: "local_storage", ok: Boolean(localStorageAvailable), level: "warning", message: localStorageAvailable ? "Armazenamento local disponível." : "Armazenamento local indisponível." },
    { id: "remote_persistence", ok: Boolean(remotePersistenceConfigured), level: "warning", message: remotePersistenceConfigured ? "Persistência remota configurada." : "Persistência remota ainda não configurada." },
    { id: "authorization_rules", ok: Boolean(authorizationRulesVerified), level: "warning", message: authorizationRulesVerified ? "Regras de autorização verificadas." : "Regras de autorização ainda não verificadas." }
  ];
  const blocked = checks.some(item => item.level === "block" && !item.ok);
  const warning = checks.some(item => item.level === "warning" && !item.ok);
  return {
    status: blocked ? "blocked" : warning ? "warning" : "ok",
    checks,
    summary: blocked ? "Acesso bloqueado por pré-requisito essencial." : warning ? "Acesso disponível com pendências técnicas registradas." : "Todas as verificações configuradas passaram."
  };
}
