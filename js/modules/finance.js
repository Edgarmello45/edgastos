import { auth, db, collection, query, where, getDocs, addDoc, doc, updateDoc, deleteDoc, serverTimestamp } from "../firebase.js";

export function initializeFinance() {
  const root = document.getElementById("financeScreen");
  const $ = id => root.querySelector("#" + id);
  const money = n => Number(n || 0).toLocaleString("pt-BR", {style:"currency",currency:"BRL"});
  const el = (tag, text, cls) => { const node=document.createElement(tag); if(text!==undefined) node.textContent=text; if(cls) node.className=cls; return node; };
  const user = () => auth?.currentUser;
  let area = "daily";
  let personal = [], payables = [], journeys = [];
  const section = el("section"); section.className="finance-panel";
  root.replaceChildren(section);

  function button(text, action, cls="finance-button") {
    const b=el("button",text,cls); b.type="button"; b.addEventListener("click",action); return b;
  }
  function field(labelText, type, name, placeholder="") {
    const wrap=el("label",labelText,"finance-field");
    const input=el("input"); input.type=type; input.name=name; input.placeholder=placeholder;
    if(type==="number") {input.min="0"; input.step="0.01";}
    wrap.append(input); return {wrap,input};
  }
  function selectField(labelText,name,options) {
    const wrap=el("label",labelText,"finance-field"), input=el("select"); input.name=name;
    options.forEach(v=>{const o=el("option",v);o.value=v;input.append(o);}); wrap.append(input); return {wrap,input};
  }
  async function load() {
    if(!user() || !db) return;
    const uid=user().uid;
    const ownRecords = name => getDocs(query(
      collection(db,name),
      where("createdBy","==",uid)
    ));
    const [p,a,j]=await Promise.all([
      ownRecords("gastos_pessoais"),
      ownRecords("contas_pagar"),
      ownRecords("uber_jornadas")
    ]);
    personal=p.docs.map(d=>({id:d.id,...d.data()}));
    payables=a.docs.map(d=>({id:d.id,...d.data()}));
    journeys=j.docs.map(d=>({id:d.id,...d.data()}));
  }
  function nav() {
    const nav=el("div",undefined,"finance-nav");
    [["daily","Gastos Diários"],["payables","Contas a Pagar"],["cards","Cartões"],["summary","Resumo Geral"]].forEach(([key,label])=>nav.append(button(label,()=>{area=key;render();},area===key?"finance-button active":"finance-button")));
    section.append(nav);
  }
  function addPersonalForm() {
    const form=el("form",undefined,"finance-form");
    const desc=field("Descrição","text","description","Ex.: mercado, farmácia");
    const cat=selectField("Categoria","category",["Alimentação","Saúde","Transporte","Moradia","Lazer","Outros"]);
    const amount=field("Valor (R$)","number","amount");
    const date=field("Data","date","date"); date.input.value=new Date().toLocaleDateString("en-CA");
    form.append(desc.wrap,cat.wrap,amount.wrap,date.wrap,button("Salvar gasto",async()=>{}, "finance-button primary"));
    form.addEventListener("submit",async e=>{e.preventDefault(); const value=Number(amount.input.value); if(!desc.input.value.trim()||!(value>0)){alert("Informe descrição e valor válido.");return;}
      try{await addDoc(collection(db,"gastos_pessoais"),{description:desc.input.value.trim(),category:cat.input.value,amount:value,date:date.input.value,createdBy:user().uid,createdAt:serverTimestamp()});await load();render();}
      catch(err){alert("Não foi possível salvar o gasto. Verifique a conexão e as permissões.");}});
    // The submit control is deliberately a native submit button.
    form.querySelector("button").type="submit";
    section.append(form);
  }
  function listDaily() {
    const heading=el("h3","Lançamentos do período");
    section.append(heading);
    const rows=[];
    personal.forEach(x=>rows.push({date:x.date||"",label:x.description||"Despesa pessoal",category:x.category||"Pessoal",amount:Number(x.amount||0),source:"Pessoal",id:x.id}));
    journeys.forEach(j=>(Array.isArray(j.expenses)?j.expenses:[]).forEach((x,i)=>rows.push({date:j.date||"",label:(x.category||"Despesa de trabalho")+(x.description?" • "+x.description:""),category:x.category||"Trabalho",amount:Number(x.amount||0),source:"Trabalho",id:j.id+"_"+i})));
    rows.sort((a,b)=>b.date.localeCompare(a.date));
    if(!rows.length){section.append(el("p","Nenhum gasto lançado ainda."));return;}
    rows.forEach(x=>{const row=el("div",undefined,"finance-row");const info=el("div");info.append(el("strong",x.label),el("small",x.date+" • "+x.category+" • "+x.source));const right=el("div");right.append(el("strong",money(x.amount)));if(x.source==="Pessoal")right.append(button("Excluir",async()=>{if(!confirm("Excluir este gasto?"))return;try{await deleteDoc(doc(db,"gastos_pessoais",x.id));await load();render();}catch(e){alert("Não foi possível excluir.");}}));row.append(info,right);section.append(row);});
  }
  function addPayableForm() {
    const form=el("form",undefined,"finance-form");
    const desc=field("Nome da conta","text","description","Ex.: energia, internet");
    const cat=selectField("Categoria","category",["Moradia","Serviços","Saúde","Educação","Assinaturas","Impostos","Outros"]);
    const amount=field("Valor (R$)","number","amount");
    const due=field("Vencimento","date","dueDate"); 
    form.append(desc.wrap,cat.wrap,amount.wrap,due.wrap);
    const submit=button("Cadastrar conta",()=>{},"finance-button primary");submit.type="submit";form.append(submit);
    form.addEventListener("submit",async e=>{e.preventDefault();const value=Number(amount.input.value);if(!desc.input.value.trim()||!(value>0)||!due.input.value){alert("Preencha nome, valor e vencimento.");return;}
      try{await addDoc(collection(db,"contas_pagar"),{description:desc.input.value.trim(),category:cat.input.value,amount:value,dueDate:due.input.value,status:"pending",createdBy:user().uid,createdAt:serverTimestamp()});await load();render();}
      catch(err){alert("Não foi possível cadastrar a conta. Verifique a conexão e as permissões.");}});
    section.append(form);
  }
  function listPayables(status) {
    const list=payables.filter(x=>status==="all"||x.status===status).sort((a,b)=>String(a.dueDate||"").localeCompare(String(b.dueDate||"")));
    if(!list.length){section.append(el("p","Nenhuma conta nesta lista."));return;}
    list.forEach(x=>{const row=el("div",undefined,"finance-row");const info=el("div");info.append(el("strong",x.description||"Conta"),el("small",(x.category||"Outros")+" • Vence: "+(x.dueDate||"sem data")+" • "+(x.status==="paid"?"Paga":"Pendente")));const right=el("div");right.append(el("strong",money(x.amount)));if(x.status!=="paid")right.append(button("Marcar paga",async()=>{try{await updateDoc(doc(db,"contas_pagar",x.id),{status:"paid",paidAt:serverTimestamp()});await load();render();}catch(e){alert("Não foi possível atualizar o pagamento.");}}));row.append(info,right);section.append(row);});
  }
  function render() {
    section.replaceChildren(); section.append(el("h2", "EdGastos")); nav();
    if(area==="daily"){section.append(el("h2","Gastos Diários"),el("p","Despesas pessoais e despesas do Trabalho exibidas juntas. Os gastos de jornada são apenas consultados aqui, sem criar uma segunda despesa."));addPersonalForm();listDaily();}
    if(area==="payables"){section.append(el("h2","Contas a Pagar"),el("p","Cadastre contas futuras e marque-as como pagas quando o pagamento acontecer."));addPayableForm();const pending=payables.filter(x=>x.status!=="paid").reduce((s,x)=>s+Number(x.amount||0),0);const paid=payables.filter(x=>x.status==="paid").reduce((s,x)=>s+Number(x.amount||0),0);section.append(el("p","Pendente: "+money(pending)+" • Pago: "+money(paid)));section.append(el("h3","Pendentes"));listPayables("pending");section.append(el("h3","Pagas"));listPayables("paid");}
    if(area==="cards"){section.append(el("h2","Cartões"),el("p","Área reservada para o módulo completo de cartões."),el("p","A estrutura visual está criada. Cadastro de cartões, compras, parcelas, fechamento e faturas será desenvolvido após definirmos suas regras para evitar cálculos financeiros incorretos."));}
    if(area==="summary"){const work=journeys.reduce((s,j)=>s+Number(j.gross||0),0),workCost=journeys.reduce((s,j)=>s+Number(j.totalExpenses||0),0),personalCost=personal.reduce((s,x)=>s+Number(x.amount||0),0),pending=payables.filter(x=>x.status!=="paid").reduce((s,x)=>s+Number(x.amount||0),0),paid=payables.filter(x=>x.status==="paid").reduce((s,x)=>s+Number(x.amount||0),0);section.append(el("h2","Resumo Geral"),el("p","Ganhos brutos do trabalho: "+money(work)),el("p","Despesas do trabalho: "+money(workCost)),el("p","Resultado do trabalho: "+money(work-workCost)),el("p","Gastos pessoais: "+money(personalCost)),el("p","Contas pendentes: "+money(pending)),el("p","Contas pagas: "+money(paid)),el("p","Gastos totais registrados (pessoais + trabalho): "+money(personalCost+workCost)));}
    section.prepend(button("← Voltar ao painel",()=>{root.style.display="none";document.getElementById("dashboard").style.display="";},"finance-button"));
  }
  return {show:async key=>{area=key||"daily";root.style.display="block";document.getElementById("dashboard").style.display="none";try{await load();render();}catch(e){section.replaceChildren(el("p","Não foi possível carregar os dados. Verifique a conexão e as permissões do Firestore."));}},hide:()=>{root.style.display="none";}};
}
