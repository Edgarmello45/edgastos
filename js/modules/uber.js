import { validateUberJourney } from "../core/cucs.mjs";

export function initializeUber(){
const uberScreen=document.getElementById("uberScreen");
  function configureTimePicker(prefix){
  const hourSelect=document.getElementById(prefix+"Hour");
  const minuteSelect=document.getElementById(prefix+"Minute");
  const hiddenInput=document.getElementById(prefix);

  for(let h=0;h<24;h++){
    const v=String(h).padStart(2,"0");
    hourSelect.add(new Option(v,v));
  }

  for(let m=0;m<60;m++){
    const v=String(m).padStart(2,"0");
    minuteSelect.add(new Option(v,v));
  }

  const update=()=>{
  hiddenInput.value=hourSelect.value && minuteSelect.value
    ? hourSelect.value+":"+minuteSelect.value
    : "";

  updateUberReport();
};

  hourSelect.addEventListener("change",update);
  minuteSelect.addEventListener("change",update);
}

configureTimePicker("uberStart");
configureTimePicker("uberEnd");

function setTodayIfEmpty(){
  const input=document.getElementById("uberDate");

  if(!input.value){
    const now=new Date();
    const localDate=new Date(
      now.getTime()-now.getTimezoneOffset()*60000
    ).toISOString().slice(0,10);

    input.value=localDate;
  }
}
  function setCurrentTime(prefix){
  const now=new Date();

  const hour=String(now.getHours()).padStart(2,"0");
  const minute=String(now.getMinutes()).padStart(2,"0");

  document.getElementById(prefix+"Hour").value=hour;
  document.getElementById(prefix+"Minute").value=minute;
  document.getElementById(prefix).value=hour+":"+minute;
  updateUberReport();
}

document.getElementById("startJourney").onclick=()=>{
  const start=document.getElementById("uberStart");

  if(start.value){
    alert("A jornada já foi iniciada às "+start.value);
    return;
  }

  setTodayIfEmpty();
  setCurrentTime("uberStart");
  alert("Jornada iniciada!");
};

document.getElementById("endJourney").onclick=()=>{
  const start=document.getElementById("uberStart");
  const end=document.getElementById("uberEnd");

  if(!start.value){
    alert("Primeiro, inicie sua jornada.");
    return;
  }

  if(end.value){
    alert("A jornada já foi encerrada às "+end.value);
    return;
  }

  setCurrentTime("uberEnd");
  alert("Jornada encerrada!");
};

const uberHistoryKey = "edgastos_uber_jornadas";

function money(value){
  return Number(value || 0).toLocaleString("pt-BR", {
    style:"currency",
    currency:"BRL"
  });
}

function getUberMetrics(){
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

  if(start && end){
    const [sh, sm] = start.split(":").map(Number);
    const [eh, em] = end.split(":").map(Number);

    minutes = (eh * 60 + em) - (sh * 60 + sm);

    if(minutes < 0) minutes += 1440;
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

function updateUberReport(){
  const m = getUberMetrics();

  document.getElementById("grossTotal").textContent = money(m.gross);
  document.getElementById("kmTotal").textContent = m.km + " km";

  document.getElementById("hoursTotal").textContent =
    Math.floor(m.minutes / 60) + " h " +
    (m.minutes % 60) + " min";

  document.getElementById("perKm").textContent = money(m.perKm);
  document.getElementById("perHour").textContent = money(m.perHour);
}

function getUberHistory(){
  try{
    return JSON.parse(localStorage.getItem(uberHistoryKey) || "[]");
  }catch(e){
    return [];
  }
}

function renderUberHistory(){
  const history = getUberHistory();
  const area = document.getElementById("uberHistory");

  area.innerHTML = "";

  if(history.length === 0){
    area.textContent = "Nenhuma jornada cadastrada.";
    return;
  }

  history.slice().reverse().forEach(item=>{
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
    area.appendChild(card);
  });
}

[
  "uberKmStart",
  "uberKmEnd",
  "gainUber",
  "gain99",
  "gainPrivate"
].forEach(id=>{
  document.getElementById(id).addEventListener("input", updateUberReport);
});

["uberStart","uberEnd"].forEach(id=>{
  document.getElementById(id).addEventListener("change", updateUberReport);
});

document.getElementById("saveUber").onclick=()=>{
  const date = document.getElementById("uberDate").value;
  const start = document.getElementById("uberStart").value;
  const end = document.getElementById("uberEnd").value;
  const kmStart = document.getElementById("uberKmStart").value;
  const kmEnd = document.getElementById("uberKmEnd").value;

  if(!date || !start || !end){
    alert("Preencha a data e registre o início e o término da jornada.");
    return;
  }

  if(kmStart === "" || kmEnd === ""){
    alert("Preencha o odômetro inicial e final.");
    return;
  }

  if(Number(kmEnd) < Number(kmStart)){
    alert("O odômetro final não pode ser menor que o inicial.");
    return;
  }

  const m = getUberMetrics();

  if(m.minutes === 0){
    alert("Confira os horários da jornada.");
    return;
  }

  const record = {
    date,
    start,
    end,
    kmStart: Number(kmStart),
    kmEnd: Number(kmEnd),
    km: m.km,
    uber: m.uber,
    nineNine: m.nineNine,
    particular: m.particular,
    gross: m.gross,
    minutes: m.minutes,
    perKm: m.perKm,
    perHour: m.perHour
  };

  const validation = validateUberJourney(record);
  if (!validation.ok) {
    alert(validation.message);
    return;
  }

  const history = getUberHistory();
  history.push(record);

  try{
    localStorage.setItem(uberHistoryKey, JSON.stringify(history));
    renderUberHistory();
    alert("Jornada salva com sucesso!");
  }catch(e){
    alert("Não foi possível salvar. Verifique o espaço disponível no navegador.");
  }
};

updateUberReport();
renderUberHistory();
  return {
    show(){
      setTodayIfEmpty();
      uberScreen.style.display="block";
    },
    hide(){
      uberScreen.style.display="none";
    }
  };
}
