import {
  auth,
  db,
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "../firebase.js";

export function initializeUber() {
  const uberScreen = document.getElementById("uberScreen");
  const historyArea = document.getElementById("uberHistory");
  const historyCollection = "uber_jornadas";
  const legacyHistoryKey = "edgastos_uber_jornadas";
  const legacyMigrationKey = "edgastos_uber_migrated_v1";

  let cloudHistory = [];
  let activeJourneyId = null;
  let savedJourneyId = null;

  function createJourneyId(user) {
    const id = typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : user.uid + "_" + Date.now() + "_" + Math.random().toString(36).slice(2);
    activeJourneyId = id;
    try {
      sessionStorage.setItem("edgastos_uber_active_" + user.uid, id);
    } catch (error) {
      console.warn("Não foi possível manter o identificador da jornada nesta sessão:", error);
    }
    savedJourneyId = null;
    return id;
  }

  function getJourneyId(user) {
    if (activeJourneyId) return activeJourneyId;
    try {
      activeJourneyId = sessionStorage.getItem("edgastos_uber_active_" + user.uid);
    } catch (error) {
      console.warn("Não foi possível recuperar o identificador da jornada:", error);
    }
    return activeJourneyId || createJourneyId(user);
  }

  function configureTimePicker(prefix) {
    const hourSelect = document.getElementById(prefix + "Hour");
    const minuteSelect = document.getElementById(prefix + "Minute");
    const hiddenInput = document.getElementById(prefix);

    for (let h = 0; h < 24; h++) {
      const value = String(h).padStart(2, "0");
      hourSelect.add(new Option(value, value));
    }

    for (let m = 0; m < 60; m++) {
      const value = String(m).padStart(2, "0");
      minuteSelect.add(new Option(value, value));
    }

    const update = () => {
      hiddenInput.value = hourSelect.value && minuteSelect.value
        ? hourSelect.value + ":" + minuteSelect.value
        : "";
      updateUberReport();
    };

    hourSelect.addEventListener("change", update);
    minuteSelect.addEventListener("change", update);
  }

  configureTimePicker("uberStart");
  configureTimePicker("uberEnd");

  function setTodayIfEmpty() {
    const input = document.getElementById("uberDate");

    if (!input.value) {
      const now = new Date();
      const localDate = new Date(
        now.getTime() - now.getTimezoneOffset() * 60000
      ).toISOString().slice(0, 10);
      input.value = localDate;
    }
  }

  function setCurrentTime(prefix) {
    const now = new Date();
    const hour = String(now.getHours()).padStart(2, "0");
    const minute = String(now.getMinutes()).padStart(2, "0");

    document.getElementById(prefix + "Hour").value = hour;
    document.getElementById(prefix + "Minute").value = minute;
    document.getElementById(prefix).value = hour + ":" + minute;
    updateUberReport();
  }

  document.getElementById("startJourney").onclick = () => {
    const start = document.getElementById("uberStart");

    if (start.value) {
      alert("A jornada já foi iniciada às " + start.value);
      return;
    }

    const user = auth?.currentUser;
    if (!user) {
      alert("Entre na sua conta antes de iniciar uma jornada.");
      return;
    }

    createJourneyId(user);
    setTodayIfEmpty();
    setCurrentTime("uberStart");
    alert("Jornada iniciada!");
  };

  document.getElementById("endJourney").onclick = () => {
    const start = document.getElementById("uberStart");
    const end = document.getElementById("uberEnd");

    if (!start.value) {
      alert("Primeiro, inicie sua jornada.");
      return;
    }

    if (end.value) {
      alert("A jornada já foi encerrada às " + end.value);
      return;
    }

    setCurrentTime("uberEnd");
    alert("Jornada encerrada!");
  };

  function money(value) {
    return Number(value || 0).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL"
    });
  }

  function getUberMetrics() {
    const kmStart = Number(document.getElementById("uberKmStart").value || 0);
    const kmEnd = Number(document.getElementById("uberKmEnd").value || 0);
    const uber = Number(document.getElementById("gainUber").value || 0);
    const nineNine = Number(document.getElementById("gain99").value || 0);
    const particular = Number(document.getElementById("gainPrivate").value || 0);

    const gross = uber + nineNine + particular;
    const km = Math.max(0, kmEnd - kmStart);
    const start = document.getElementById("uberStart").value;
    const end = document.getElementById("uberEnd").value;
    let minutes = 0;

    if (start && end) {
      const [startHour, startMinute] = start.split(":").map(Number);
      const [endHour, endMinute] = end.split(":").map(Number);
      minutes = (endHour * 60 + endMinute) - (startHour * 60 + startMinute);
      if (minutes < 0) minutes += 1440;
    }

    const hours = minutes / 60;

    return {
      uber,
      nineNine,
      particular,
      gross,
      km,
      minutes,
      hours,
      perKm: km > 0 ? gross / km : 0,
      perHour: hours > 0 ? gross / hours : 0
    };
  }

  function updateUberReport() {
    const metrics = getUberMetrics();

    document.getElementById("grossTotal").textContent = money(metrics.gross);
    document.getElementById("kmTotal").textContent = metrics.km + " km";
    document.getElementById("hoursTotal").textContent =
      Math.floor(metrics.minutes / 60) + " h " +
      (metrics.minutes % 60) + " min";
    document.getElementById("perKm").textContent = money(metrics.perKm);
    document.getElementById("perHour").textContent = money(metrics.perHour);
  }

  function renderUberHistory() {
    historyArea.innerHTML = "";

    if (cloudHistory.length === 0) {
      historyArea.textContent = "Nenhuma jornada cadastrada.";
      return;
    }

    cloudHistory
      .slice()
      .sort((a, b) => {
        const dateOrder = String(b.date || "").localeCompare(String(a.date || ""));
        return dateOrder || String(b.start || "").localeCompare(String(a.start || ""));
      })
      .forEach(item => {
        const card = document.createElement("div");
        card.style.cssText =
          "background:#f1f6f2;padding:14px;margin:12px 0;border-radius:14px;border:1px solid #dce9df;color:#173b27";

        const title = document.createElement("strong");
        title.textContent = item.date + " • " + item.start + " às " + item.end;

        const details = document.createElement("p");
        details.textContent =
          "Bruto: " + money(item.gross) +
          " | Distância: " + item.km + " km";

        const averages = document.createElement("p");
        averages.textContent =
          "Por km: " + money(item.perKm) +
          " | Por hora: " + money(item.perHour);

        card.append(title, details, averages);
        historyArea.appendChild(card);
      });
  }

  async function migrateLegacyHistory(user) {
    let legacyHistory;

    try {
      if (localStorage.getItem(legacyMigrationKey) === "true") return;

      legacyHistory = JSON.parse(
        localStorage.getItem(legacyHistoryKey) || "[]"
      );
    } catch (error) {
      console.warn(
        "Não foi possível ler o histórico antigo do navegador. Os dados locais foram preservados:",
        error
      );
      return;
    }

    if (!Array.isArray(legacyHistory) || legacyHistory.length === 0) {
      try {
        localStorage.setItem(legacyMigrationKey, "true");
      } catch (error) {
        console.warn("Não foi possível registrar a migração local:", error);
      }
      return;
    }

    for (let index = 0; index < legacyHistory.length; index++) {
      const item = legacyHistory[index];
      const legacyId = "legacy_" + user.uid + "_" + index;

      await setDoc(doc(db, historyCollection, legacyId), {
        ...item,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        migratedFromLocalStorage: true
      });
    }

    try {
      localStorage.setItem(legacyMigrationKey, "true");
      localStorage.removeItem(legacyHistoryKey);
    } catch (error) {
      console.warn(
        "O histórico foi migrado, mas a limpeza do armazenamento local não foi concluída:",
        error
      );
    }
  }

  async function loadUberHistory() {
    const user = auth?.currentUser;

    if (!user || !db) {
      historyArea.textContent = "Entre na sua conta para carregar o histórico.";
      return;
    }

    historyArea.textContent = "Carregando histórico do banco de dados...";

    try {
      await migrateLegacyHistory(user);
      const snapshot = await getDocs(collection(db, historyCollection));
      cloudHistory = snapshot.docs.map(documentSnapshot => ({
        id: documentSnapshot.id,
        ...documentSnapshot.data()
      }));
      renderUberHistory();
    } catch (error) {
      console.error("Erro ao carregar histórico do Firestore:", error);
      historyArea.textContent =
        "Não foi possível carregar o histórico na nuvem. Verifique sua conexão e as permissões do banco.";
    }
  }

  [
    "uberKmStart",
    "uberKmEnd",
    "gainUber",
    "gain99",
    "gainPrivate"
  ].forEach(id => {
    document.getElementById(id).addEventListener("input", updateUberReport);
  });

  ["uberStart", "uberEnd"].forEach(id => {
    document.getElementById(id).addEventListener("change", updateUberReport);
  });

  document.getElementById("saveUber").onclick = async () => {
    const user = auth?.currentUser;
    const date = document.getElementById("uberDate").value;
    const start = document.getElementById("uberStart").value;
    const end = document.getElementById("uberEnd").value;
    const kmStart = document.getElementById("uberKmStart").value;
    const kmEnd = document.getElementById("uberKmEnd").value;
    const saveButton = document.getElementById("saveUber");

    if (!user || !db) {
      alert("Entre na sua conta antes de salvar uma jornada.");
      return;
    }

    if (!date || !start || !end) {
      alert("Preencha a data e registre o início e o término da jornada.");
      return;
    }

    if (kmStart === "" || kmEnd === "") {
      alert("Preencha o odômetro inicial e final.");
      return;
    }

    if (Number(kmEnd) < Number(kmStart)) {
      alert("O odômetro final não pode ser menor que o inicial.");
      return;
    }

    const metrics = getUberMetrics();

    if (metrics.minutes === 0) {
      alert("Confira os horários da jornada.");
      return;
    }

    const journeyId = getJourneyId(user);

    if (savedJourneyId === journeyId) {
      alert("Esta jornada já foi salva. Inicie uma nova jornada para registrar outro trabalho.");
      return;
    }

    const record = {
      date,
      start,
      end,
      kmStart: Number(kmStart),
      kmEnd: Number(kmEnd),
      km: metrics.km,
      uber: metrics.uber,
      nineNine: metrics.nineNine,
      particular: metrics.particular,
      gross: metrics.gross,
      minutes: metrics.minutes,
      perKm: metrics.perKm,
      perHour: metrics.perHour,
      createdBy: user.uid,
      createdAt: serverTimestamp()
    };

    saveButton.disabled = true;
    saveButton.textContent = "Salvando...";

    try {
      const journeyRef = doc(db, historyCollection, journeyId);
      const existingJourney = await getDoc(journeyRef);

      if (existingJourney.exists()) {
        savedJourneyId = journeyId;
        alert("Esta jornada já consta no banco de dados. Não foi criado outro registro.");
        await loadUberHistory();
        return;
      }

      await setDoc(journeyRef, record);
      savedJourneyId = journeyId;
      alert("Jornada salva com sucesso no banco de dados!");
      await loadUberHistory();
    } catch (error) {
      console.error("Erro ao salvar jornada no Firestore:", error);
      alert("Não foi possível salvar a jornada na nuvem. Seus dados não foram confirmados; tente novamente quando a conexão estiver estável.");
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "Salvar jornada";
    }
  };

  updateUberReport();
  renderUberHistory();

  return {
    show() {
      setTodayIfEmpty();
      uberScreen.style.display = "block";
      loadUberHistory();
    },
    hide() {
      uberScreen.style.display = "none";
    }
  };
}
