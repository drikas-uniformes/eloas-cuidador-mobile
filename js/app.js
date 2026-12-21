const DB_KEY = "eloas_care_mobile_db_v1";

function carregarDB() {
  const padrao = {
    config: { empresa: "Eloa's Cuidador Pro", pix: "", cidade: "Camboriu", senha: "1234", logo: "" },
    idosos: [], remedios: [], diario: [], agenda: [], escalas: [], caixa: []
  };
  try {
    return Object.assign(padrao, JSON.parse(localStorage.getItem(DB_KEY) || "{}"));
  } catch { return padrao; }
}

function salvarDB(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function fazerLogin() {
  const u = document.getElementById("login-user").value.trim().toLowerCase();
  const s = document.getElementById("login-pass").value.trim();
  const db = carregarDB();
  if (u === "admin" && s === db.config.senha) {
    document.getElementById("tela-login").classList.remove("open");
    iniciarAppMobile();
  } else {
    alert("Usuário ou senha incorretos!");
  }
}

function abrirTrocaSenha() {
  const atual = prompt("Digite a senha atual:");
  if (atual === null) return;
  const db = carregarDB();
  if (atual !== db.config.senha) { alert("Senha atual incorreta!"); return; }
  const nova = prompt("Digite a nova senha (mínimo 4 caracteres):");
  if (nova && nova.trim().length >= 4) {
    db.config.senha = nova.trim();
    salvarDB(db);
    alert("✅ Nova senha salva com sucesso!");
  }
}

function sairApp() {
  if (confirm("Deseja salvar tudo e bloquear o aplicativo?")) {
    salvarDB(carregarDB());
    document.getElementById("login-pass").value = "";
    document.getElementById("tela-login").classList.add("open");
  }
}

function mudarAba(aba, btn) {
  document.querySelectorAll(".sec").forEach(s => s.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
  document.getElementById("sec-" + aba).classList.add("active");
  if (btn) btn.classList.add("active");
  atualizarSelectsIdosos();
  if (aba === "inicio") atualizarRobo();
}

function maskCPF(el) {
  let v = el.value.replace(/\D/g, "").slice(0, 11);
  v = v.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  el.value = v;
}

function maskTel(el) {
  let v = el.value.replace(/\D/g, "").slice(0, 11);
  v = v.replace(/^(\d{2})(\d)/g, "($1) $2").replace(/(\d)(\d{4})$/, "$1-$2");
  el.value = v;
}

function maskCEP(el) {
  let v = el.value.replace(/\D/g, "").slice(0, 8);
  el.value = v.replace(/^(\d{5})(\d)/, "$1-$2");
}

function maskData(el) {
  let v = el.value.replace(/\D/g, "").slice(0, 8);
  v = v.replace(/(\d{2})(\d)/, "$1/$2").replace(/(\d{2})(\d)/, "$1/$2");
  el.value = v;
}

function maskHora(el) {
  let v = el.value.replace(/\D/g, "").slice(0, 4);
  el.value = v.replace(/(\d{2})(\d)/, "$1:$2");
}

function maskMoeda(el) {
  let v = el.value.replace(/\D/g, "");
  if (!v) { el.value = ""; return; }
  el.value = "R$ " + (parseInt(v, 10) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function moedaParaFloat(txt) {
  return parseFloat((txt || "0").replace("R$", "").replace(/\./g, "").replace(",", ".").trim()) || 0;
}

function floatParaMoeda(num) {
  return "R$ " + Number(num || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
async function buscarCEP() {
  const cep = document.getElementById("idoso-cep").value.replace(/\D/g, "");
  if (cep.length !== 8) { alert("Digite um CEP válido com 8 números."); return; }
  try {
    let res = await fetch(["https://viacep.com.br", cep, "/json/"].join(""));
    let d = await res.json();
    if (!d.erro && d.localidade) {
      const loc = [d.logradouro, d.bairro].filter(Boolean).join(", ");
      document.getElementById("idoso-end").value = loc ? `${loc} - ${d.localidade}/${d.uf}` : `${d.localidade}/${d.uf} (CEP Único)`;
      return;
    }
  } catch {}
  try {
    let res2 = await fetch(["https://brasilapi.com.br", cep].join(""));
    let d2 = await res2.json();
    if (d2.city) {
      const loc = [d2.street, d2.neighborhood].filter(Boolean).join(", ");
      document.getElementById("idoso-end").value = loc ? `${loc} - ${d2.city}/${d2.state}` : `${d2.city}/${d2.state}`;
    }
  } catch { alert("CEP não encontrado."); }
}

function atualizarRobo() {
  const db = carregarDB();
  const alertas = [];
  const agora = new Date();
  const horaPrefixo = String(agora.getHours()).padStart(2, "0") + ":";
  const hoje = agora.toLocaleDateString("pt-BR");

  db.remedios.forEach(m => {
    if (m.hora && m.hora.includes(horaPrefixo)) alertas.push(`💊 REMÉDIO (${m.hora}): ${m.nome} (${m.dose}) - ${m.idosoNome}`);
    if (Number(m.est) <= Number(m.min)) alertas.push(`📦 ESTOQUE BAIXO: ${m.nome} de ${m.idosoNome} (Restam ${m.est})`);
  });
  db.agenda.forEach(a => {
    if (a.data === hoje) alertas.push(`📅 HOJE (${a.hora}): ${a.titulo} - ${a.idosoNome}`);
  });
  db.diario.slice(0, 5).forEach(d => {
    if (parseFloat((d.temp || "0").replace(",", ".")) >= 37.8) alertas.push(`🌡️ FEBRE: ${d.idosoNome} registrou ${d.temp}°C`);
    if (d.sat && parseInt(d.sat) < 92) alertas.push(`🫁 SATURAÇÃO BAIXA: ${d.idosoNome} (${d.sat}%)`);
  });

  const box = document.getElementById("lista-alertas-robo");
  box.innerHTML = alertas.length
    ? alertas.map(a => `<div class="alerta-robo">${a}</div>`).join("")
    : `<div class="alerta-robo" style="border-color:#16A34A;color:#86EFAC;">🤖 Robô Vigilante: Tudo tranquilo! Nenhum alerta pendente.</div>`;

  document.getElementById("kpi-idosos").innerText = db.idosos.length;
  document.getElementById("kpi-remedios").innerText = db.remedios.length;
  document.getElementById("kpi-escalas").innerText = db.escalas.length;
}

function atualizarSelectsIdosos() {
  const db = carregarDB();
  const opts = db.idosos.map(i => `<option value="${i.id}">${i.nome}</option>`).join("");
  ["med-idoso", "dia-idoso", "ag-idoso", "esc-idoso"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = opts || `<option value="">Cadastre um idoso primeiro</option>`;
  });
  const cxEl = document.getElementById("cx-idoso");
  if (cxEl) cxEl.innerHTML = `<option value="Geral">Geral / Agência</option>` + db.idosos.map(i => `<option value="${i.nome}">${i.nome}</option>`).join("");
}

function salvarIdoso() {
  const nome = document.getElementById("idoso-nome").value.trim();
  if (!nome) { alert("Informe o nome do idoso."); return; }
  const db = carregarDB();
  const idEdit = document.getElementById("idoso-id").value;
  const obj = {
    id: idEdit ? Number(idEdit) : Date.now(),
    nome,
    cpf: document.getElementById("idoso-cpf").value.trim(),
    sangue: document.getElementById("idoso-sangue").value.trim(),
    resp: document.getElementById("idoso-resp").value.trim(),
    tel: document.getElementById("idoso-tel").value.trim(),
    cep: document.getElementById("idoso-cep").value.trim(),
    end: document.getElementById("idoso-end").value.trim(),
    plano: document.getElementById("idoso-plano").value.trim(),
    alergias: document.getElementById("idoso-alergias").value.trim(),
  };
  if (idEdit) {
    const idx = db.idosos.findIndex(x => x.id === Number(idEdit));
    if (idx >= 0) db.idosos[idx] = obj;
  } else { db.idosos.unshift(obj); }
  salvarDB(db);
  limparIdoso();
  renderIdosos();
  atualizarSelectsIdosos();
}

function limparIdoso() {
  ["idoso-id","idoso-nome","idoso-cpf","idoso-sangue","idoso-resp","idoso-tel","idoso-cep","idoso-end","idoso-plano","idoso-alergias"].forEach(i => document.getElementById(i).value = "");
}

function editarIdoso(id) {
  const i = carregarDB().idosos.find(x => x.id === id);
  if (!i) return;
  document.getElementById("idoso-id").value = i.id;
  document.getElementById("idoso-nome").value = i.nome;
  document.getElementById("idoso-cpf").value = i.cpf;
  document.getElementById("idoso-sangue").value = i.sangue;
  document.getElementById("idoso-resp").value = i.resp;
  document.getElementById("idoso-tel").value = i.tel;
  document.getElementById("idoso-cep").value = i.cep;
  document.getElementById("idoso-end").value = i.end;
  document.getElementById("idoso-plano").value = i.plano;
  document.getElementById("idoso-alergias").value = i.alergias;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function excluirItem(colecao, id, renderFn) {
  if (!confirm("Deseja excluir este registro?")) return;
  const db = carregarDB();
  db[colecao] = db[colecao].filter(x => x.id !== id);
  salvarDB(db);
  renderFn();
}

function renderIdosos() {
  const filtro = (document.getElementById("busca-idoso").value || "").toLowerCase();
  const lista = carregarDB().idosos.filter(i => i.nome.toLowerCase().includes(filtro) || (i.cpf || "").includes(filtro));
  document.getElementById("lista-idosos").innerHTML = lista.map(i =>
    '<div class="item-lista">' +
      `<h4>🧓 ${i.nome} ${i.sangue ? `(${i.sangue})` : ""}</h4>` +
      `<p><b>Resp:</b> ${i.resp || "-"} • ${i.tel || "-"}<br><b>Alertas:</b> ${i.alergias || "Nenhum"}</p>` +
      '<div class="item-acoes">' +
        `<button class="btn btn-blue btn-sm" onclick="editarIdoso(${i.id})">✏️ Alterar</button>` +
        `<button class="btn btn-purple btn-sm" onclick="abrirQREmergencia(${i.id})">📱 QR Emergência</button>` +
        `<button class="btn btn-red btn-sm" onclick="excluirItem('idosos', ${i.id}, renderIdosos)">🗑️ Excluir</button>` +
      '</div>' +
    '</div>'
  ).join("");
}
function salvarRemedio() {
  const sel = document.getElementById("med-idoso");
  const nome = document.getElementById("med-nome").value.trim();
  if (!sel.value || !nome) { alert("Selecione o paciente e digite o medicamento."); return; }
  const db = carregarDB();
  db.remedios.unshift({
    id: Date.now(),
    idosoNome: sel.options[sel.selectedIndex].text,
    nome,
    dose: document.getElementById("med-dose").value.trim(),
    hora: document.getElementById("med-hora").value.trim(),
    est: Number(document.getElementById("med-est").value || 0),
    min: Number(document.getElementById("med-min").value || 5),
  });
  salvarDB(db);
  ["med-nome","med-dose","med-hora"].forEach(i => document.getElementById(i).value = "");
  renderRemedios();
}

function darDoseMobile(id) {
  const db = carregarDB();
  const m = db.remedios.find(x => x.id === id);
  if (m) {
    m.est = Math.max(0, Number(m.est) - 1);
    salvarDB(db);
    renderRemedios();
    alert(`✅ Dose de ${m.nome} registrada às ${new Date().toLocaleTimeString("pt-BR",{hour:'2-digit',minute:'2-digit'})}!`);
  }
}

function renderRemedios() {
  document.getElementById("lista-remedios").innerHTML = carregarDB().remedios.map(m =>
    `<div class="item-lista" style="border-left-color:${m.est <= m.min ? '#EF4444' : '#16A34A'}">` +
      `<h4>💊 ${m.nome} (${m.dose || "1 un"})</h4>` +
      `<p><b>Paciente:</b> ${m.idosoNome} • <b>Horários:</b> ${m.hora || "-"}<br><b>Estoque:</b> ${m.est} un. (Mín: ${m.min})</p>` +
      '<div class="item-acoes">' +
        `<button class="btn btn-green btn-sm" onclick="darDoseMobile(${m.id})">✅ Dar Dose (-1)</button>` +
        `<button class="btn btn-red btn-sm" onclick="excluirItem('remedios', ${m.id}, renderRemedios)">🗑️ Excluir</button>` +
      '</div>' +
    '</div>'
  ).join("");
}

function salvarDiario() {
  const sel = document.getElementById("dia-idoso");
  if (!sel.value) { alert("Cadastre um paciente primeiro."); return; }
  const db = carregarDB();
  db.diario.unshift({
    id: Date.now(),
    dataHora: new Date().toLocaleString("pt-BR"),
    idosoNome: sel.options[sel.selectedIndex].text,
    pa: document.getElementById("dia-pa").value.trim() || "-",
    glic: document.getElementById("dia-glic").value.trim() || "-",
    temp: document.getElementById("dia-temp").value.trim() || "-",
    sat: document.getElementById("dia-sat").value.trim() || "-",
    agua: document.getElementById("dia-agua").value || "0",
    cuid: document.getElementById("dia-cuid").value.trim() || "Plantonista",
    rotina: document.getElementById("dia-rotina").value,
    obs: document.getElementById("dia-obs").value.trim()
  });
  salvarDB(db);
  ["dia-pa","dia-glic","dia-temp","dia-sat","dia-agua","dia-obs"].forEach(i => document.getElementById(i).value = "");
  renderDiario();
}

function enviarPlantaoWhats(id) {
  const d = carregarDB().diario.find(x => x.id === id);
  if (!d) return;
  const txt = `*PASSAGEM DE PLANTAO - ELOA'S CARE*%0A*Paciente:* ${d.idosoNome}%0A*Data/Hora:* ${d.dataHora}%0A*Sinais:* PA ${d.pa} | Glic ${d.glic} | Temp ${d.temp}°C | Sat ${d.sat}%0A*Agua:* ${d.agua}ml%0A*Rotina:* ${d.rotina}%0A*Cuidador:* ${d.cuid}%0A*Obs:* ${d.obs}`;
  window.open(["https://wa.me", txt].join(""), "_blank");
}

function renderDiario() {
  document.getElementById("lista-diario").innerHTML = carregarDB().diario.map(d =>
    '<div class="item-lista">' +
      `<h4>📋 ${d.idosoNome} • <small>${d.dataHora}</small></h4>` +
      `<p><b>PA:</b> ${d.pa} | <b>Glic:</b> ${d.glic} | <b>Temp:</b> ${d.temp}°C | <b>Sat:</b> ${d.sat} | <b>Água:</b> ${d.agua}ml<br>` +
      `<b>Rotina:</b> ${d.rotina}<br><b>Cuidador:</b> ${d.cuid} ${d.obs ? `• <i>${d.obs}</i>` : ""}</p>` +
      '<div class="item-acoes">' +
        `<button class="btn btn-whats btn-sm" onclick="enviarPlantaoWhats(${d.id})">📲 Enviar WhatsApp</button>` +
        `<button class="btn btn-red btn-sm" onclick="excluirItem('diario', ${d.id}, renderDiario)">🗑️ Excluir</button>` +
      '</div>' +
    '</div>'
  ).join("");
}

function salvarAgenda() {
  const sel = document.getElementById("ag-idoso");
  const titulo = document.getElementById("ag-titulo").value.trim();
  const data = document.getElementById("ag-data").value.trim();
  const hora = document.getElementById("ag-hora").value.trim();
  if (!sel.value || !titulo || !data) { alert("Preencha paciente, compromisso e data."); return; }
  const db = carregarDB();
  db.agenda.unshift({ id: Date.now(), idosoNome: sel.options[sel.selectedIndex].text, titulo, data, hora, obs: document.getElementById("ag-obs").value.trim() });
  salvarDB(db);
  ["ag-titulo","ag-data","ag-hora","ag-obs"].forEach(i => document.getElementById(i).value = "");
  renderAgenda();
}

function renderAgenda() {
  document.getElementById("lista-agenda").innerHTML = carregarDB().agenda.map(a =>
    '<div class="item-lista">' +
      `<h4>📅 ${a.data} às ${a.hora} • ${a.titulo}</h4>` +
      `<p><b>Paciente:</b> ${a.idosoNome}<br>${a.obs || ""}</p>` +
      '<div class="item-acoes">' +
        `<button class="btn btn-red btn-sm" onclick="excluirItem('agenda', ${a.id}, renderAgenda)">🗑️ Excluir</button>` +
      '</div>' +
    '</div>'
  ).join("");
}

function salvarEscala() {
  const cuid = document.getElementById("esc-cuid").value.trim();
  const sel = document.getElementById("esc-idoso");
  const data = document.getElementById("esc-data").value.trim();
  if (!cuid || !sel.value || !data) { alert("Preencha cuidador, paciente e data."); return; }
  const db = carregarDB();
  db.escalas.unshift({
    id: Date.now(), cuid, idosoNome: sel.options[sel.selectedIndex].text,
    data, valor: moedaParaFloat(document.getElementById("esc-valor").value),
    turno: document.getElementById("esc-turno").value
  });
  salvarDB(db);
  ["esc-cuid","esc-data","esc-valor"].forEach(i => document.getElementById(i).value = "");
  renderEscala();
}

function renderEscala() {
  document.getElementById("lista-escala").innerHTML = carregarDB().escalas.map(e =>
    '<div class="item-lista">' +
      `<h4>👩‍⚕️ ${e.cuid} • ${e.data}</h4>` +
      `<p><b>Paciente:</b> ${e.idosoNome} • <b>Turno:</b> ${e.turno}<br><b>Valor:</b> ${floatParaMoeda(e.valor)}</p>` +
      '<div class="item-acoes">' +
        `<button class="btn btn-red btn-sm" onclick="excluirItem('escalas', ${e.id}, renderEscala)">🗑️ Excluir</button>` +
      '</div>' +
    '</div>'
  ).join("");
}
function salvarCaixa() {
  const desc = document.getElementById("cx-desc").value.trim();
  const valor = moedaParaFloat(document.getElementById("cx-valor").value);
  if (!desc || valor <= 0) { alert("Informe a descrição e um valor maior que zero."); return; }
  const db = carregarDB();
  db.caixa.unshift({
    id: Date.now(),
    data: new Date().toLocaleDateString("pt-BR"),
    tipo: document.getElementById("cx-tipo").value,
    valor, desc,
    idoso: document.getElementById("cx-idoso").value
  });
  salvarDB(db);
  ["cx-desc","cx-valor"].forEach(i => document.getElementById(i).value = "");
  renderCaixa();
}

function renderCaixa() {
  const lista = carregarDB().caixa;
  let ent = 0, sai = 0;
  lista.forEach(c => c.tipo.includes("Entrada") ? ent += c.valor : sai += c.valor);
  document.getElementById("cx-ent").innerText = floatParaMoeda(ent);
  document.getElementById("cx-sai").innerText = floatParaMoeda(sai);
  document.getElementById("cx-sal").innerText = floatParaMoeda(ent - sai);

  document.getElementById("lista-caixa").innerHTML = lista.map(c =>
    `<div class="item-lista" style="border-left-color:${c.tipo.includes('Entrada') ? '#16A34A' : '#DC2626'}">` +
      `<h4>${c.tipo.includes('Entrada') ? '🟢' : '🔴'} ${floatParaMoeda(c.valor)} • ${c.desc}</h4>` +
      `<p><b>Paciente:</b> ${c.idoso} • <b>Data:</b> ${c.data}</p>` +
      '<div class="item-acoes">' +
        `<button class="btn btn-blue btn-sm" onclick="gerarPixMobile(${c.id})">💠 QR Code PIX</button>` +
        `<button class="btn btn-red btn-sm" onclick="excluirItem('caixa', ${c.id}, renderCaixa)">🗑️ Excluir</button>` +
      '</div>' +
    '</div>'
  ).join("");
}

function crc16Pix(payload) {
  let crc = 0xFFFF;
  for (let i = 0; i < payload.length; i++) {
    crc ^= (payload.charCodeAt(i) << 8);
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
      crc &= 0xFFFF;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function gerarPixMobile(id) {
  const db = carregarDB();
  if (!db.config.pix) { alert("Cadastre sua Chave PIX na aba Config primeiro!"); return; }
  const item = db.caixa.find(x => x.id === id);
  if (!item) return;
  const chave = db.config.pix.trim();
  const nome = (db.config.empresa || "ELOAS CARE").replace(/[^a-zA-Z0-9 ]/g, "").toUpperCase().slice(0, 25) || "ELOAS CARE";
  const cid = (db.config.cidade || "CAMBORIU").replace(/[^a-zA-Z0-9 ]/g, "").toUpperCase().slice(0, 15) || "CAMBORIU";
  const val = Number(item.valor).toFixed(2);
  const c26 = `0014br.gov.bcb.pix01${String(chave.length).padStart(2,"0")}${chave}`;
  const raw = `00020126${String(c26.length).padStart(2,"0")}${c26}52040000530398654${String(val.length).padStart(2,"0")}${val}5802BR59${String(nome.length).padStart(2,"0")}${nome}60${String(cid.length).padStart(2,"0")}${cid}62070503PIX6304`;
  const payload = raw + crc16Pix(raw);
  mostrarModalQR("💠 Pagamento PIX Oficial", `${item.idoso} • ${floatParaMoeda(item.valor)}`, payload);
}

function abrirQREmergencia(id) {
  const i = carregarDB().idosos.find(x => x.id === id);
  if (!i) return;
  const txt = `FICHA EMERGENCIA - ELOAS CARE\nPaciente: ${i.nome}\nSangue: ${i.sangue}\nAlertas: ${i.alergias}\nResp: ${i.resp} (${i.tel})`;
  mostrarModalQR("📱 QR Code de Emergência", i.nome, txt);
}

function mostrarModalQR(titulo, sub, textoQR) {
  document.getElementById("modal-qr-titulo").innerText = titulo;
  document.getElementById("modal-qr-sub").innerText = sub;
  document.getElementById("qr-payload-txt").value = textoQR;
  const cont = document.getElementById("qr-container");
  cont.innerHTML = "";
  new QRCode(cont, { text: textoQR, width: 210, height: 210 });
  document.getElementById("modal-qr").classList.add("open");
}

function copiarPayloadQR() {
  const el = document.getElementById("qr-payload-txt");
  el.select();
  navigator.clipboard.writeText(el.value);
  alert("✅ Código copiado!");
}

function fecharModalQR() {
  document.getElementById("modal-qr").classList.remove("open");
}

function carregarLogoMobile(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const db = carregarDB();
    db.config.logo = e.target.result;
    salvarDB(db);
    document.getElementById("app-logo").src = db.config.logo;
  };
  reader.readAsDataURL(file);
}

function salvarConfig() {
  const db = carregarDB();
  db.config.empresa = document.getElementById("cfg-empresa").value.trim() || "Eloa's Cuidador Pro";
  db.config.pix = document.getElementById("cfg-pix").value.trim();
  db.config.cidade = document.getElementById("cfg-cidade").value.trim() || "Camboriu";
  salvarDB(db);
  document.getElementById("app-empresa").innerText = db.config.empresa.toUpperCase();
  alert("✅ Configurações salvas!");
}

function exportarBackup() {
  const blob = new Blob([JSON.stringify(carregarDB(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `Backup_Eloas_Mobile_${new Date().toISOString().slice(0,10)}.json`;
  a.click();
}

function importarBackup(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const dados = JSON.parse(e.target.result);
      if (!dados || !Array.isArray(dados.idosos)) {
        alert("⚠️ Arquivo inválido! Selecione um backup .JSON do Eloa's Care.");
        return;
      }
      if (confirm("Deseja restaurar este backup? Os dados atuais serão atualizados.")) {
        const atual = carregarDB();
        const mesclado = Object.assign(atual, dados);
        salvarDB(mesclado);
        iniciarAppMobile();
        alert("✅ Backup restaurado com sucesso!");
      }
    } catch {
      alert("❌ Erro ao ler o arquivo. Verifique se é um backup .JSON válido.");
    }
    input.value = "";
  };
  reader.readAsText(file);
}

function iniciarAppMobile() {
  const db = carregarDB();
  document.getElementById("app-empresa").innerText = (db.config.empresa || "ELOA'S CARE MOBILE").toUpperCase();
  document.getElementById("cfg-empresa").value = db.config.empresa || "Eloa's Cuidador Pro";
  document.getElementById("cfg-pix").value = db.config.pix || "";
  document.getElementById("cfg-cidade").value = db.config.cidade || "Camboriu";
  if (db.config.logo) document.getElementById("app-logo").src = db.config.logo;
  document.getElementById("info-tela-mobile").innerText = `Tela: ${window.innerWidth}x${window.innerHeight}px • Autoajustado`;

  atualizarSelectsIdosos();
  renderIdosos();
  renderRemedios();
  renderDiario();
  renderAgenda();
  renderEscala();
  renderCaixa();
  atualizarRobo();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}
