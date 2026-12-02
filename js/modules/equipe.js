import { db } from "../firebase.js";
import { traduzErro } from "../auth.js";
import { esc, toast, auditar, fmtDia } from "../util.js";
import { carregarEquipe } from "../core/equipe.js";
import { DIAS, diaSemana, somaDias } from "../core/rotinas.js";
import { analisarMes, previstoNoDia, semana, fmtMin, TIPOS_FOLGA } from "../core/escala.js";
import { abaInicial } from "../core/inicio-config.js";
import { aplicarEdicoes, validarEdicao, ACOES_EDICAO } from "../core/ponto-edicao.js";
import { TIPOS_PONTO, diaFortaleza, horaFortaleza, fmtHoras, situacao, agruparTurnos, totalSegundos, mesAtual, inicioMesMs, fimMesMs } from "../core/ponto.js";
import {
  collection, doc, onSnapshot, addDoc, updateDoc, setDoc, deleteDoc, runTransaction, query, where, orderBy, Timestamp, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const erro = (e) => { console.error(e); toast(e.message === "JA_FEITO" ? "Este pedido já foi decidido por outra pessoa." : traduzErro(e)); };
const csvCel = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const SIT = { fora: ["", "Fora"], trabalhando: ["ok", "Trabalhando"], intervalo: ["", "Em intervalo"], esquecido: ["bad", "Turno aberto (saída esquecida?)"] };
const ST_AJ = { pendente: ["", "Pendente"], aprovado: ["ok", "Aprovado"], recusado: ["bad", "Recusado"] };

export async function render(el, { perfil }) {
  const admin = perfil.papel === "admin", uid = perfil.uid;
  const equipe = await carregarEquipe(perfil);
  let aba = "hoje", mes = mesAtual(), reg = {}, ajustes = [], fichas = {}, fFunc = "", editando = null, subs = [], cfgPonto = {}, consent = {}, edicoes = [], editReg = null, folgas = [], semRef = diaFortaleza(Date.now());

  el.innerHTML = `<div id="raiz">
    <div id="abas" class="flex flex-wrap gap-3 mb-5"></div><div id="corpo"></div>
    <dialog id="dF"><form id="fF" class="space-y-4"><h2 class="h2" id="tF"></h2>
      <label>Cargo<input name="cargo" maxlength="60" class="input" placeholder="Ex.: Chapeiro, Atendente"></label>
      <div class="grid grid-cols-2 gap-4"><label>Telefone / WhatsApp<input name="telefone" maxlength="30" class="input"></label>
        <label>Data de admissão<input name="admissao" type="date" class="input"></label></div>
      <div class="grid grid-cols-2 gap-4"><label>Horário de entrada<input name="horaEntrada" type="time" class="input"></label><label>Horário de saída<input name="horaSaida" type="time" class="input"></label></div>
      <fieldset><legend class="text-sm font-semibold text-ink/70 mb-2">Dias de trabalho</legend><div class="flex flex-wrap gap-3">${DIAS.map((d, i) => `<label class="flex items-center gap-2" style="font-size:1rem;color:inherit"><input type="checkbox" name="dias" value="${i}"> ${d}</label>`).join("")}</div></fieldset>
      <label>Jornada diária (horas)<input name="jornada" inputmode="decimal" class="input" placeholder="Ex.: 8"></label>
      <label>Observações<textarea name="obs" rows="3" maxlength="400" class="input"></textarea></label>
      <div class="flex gap-3 justify-end"><button type="button" data-fechar="dF" class="btn-alt">Cancelar</button><button class="btn">Salvar</button></div></form></dialog>
    <dialog id="dFo"><form id="fFo" class="space-y-4"><h2 class="h2">Lançar folga ou dia extra</h2>
      <label>Funcionário<select name="uid" class="input">${equipe.map((m) => `<option value="${m.uid}">${esc(m.nome)}</option>`).join("")}</select></label>
      <div class="grid grid-cols-2 gap-4"><label>Dia<input name="data" type="date" required class="input"></label>
        <label>Tipo<select name="tipo" class="input">${Object.entries(TIPOS_FOLGA).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label></div>
      <label>Observação (opcional)<input name="obs" maxlength="120" class="input"></label>
      <p class="text-xs text-ink/70">Folga, atestado e férias tiram a pessoa da escala nesse dia (não conta falta). "Dia extra" a coloca na escala num dia em que ela normalmente não trabalha, no horário da ficha.</p>
      <div class="flex gap-3 justify-end"><button type="button" data-fechar="dFo" class="btn-alt">Cancelar</button><button class="btn">Salvar</button></div></form></dialog>
    <dialog id="dE"><form id="fE" class="space-y-4"><h2 class="h2" id="tE"></h2><p class="text-sm text-ink/70" id="pE"></p>
      <label>O que fazer<select name="acao" class="input"><option value="alterar">Alterar horário/tipo</option><option value="anular">Anular o registro</option></select></label>
      <label data-so="novo">Tipo<select name="tipo" class="input">${Object.entries(TIPOS_PONTO).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label>
      <div class="grid grid-cols-2 gap-4" data-so="novo"><label>Dia<input name="dia" type="date" required class="input"></label><label>Hora<input name="hora" type="time" required class="input"></label></div>
      <label>Motivo (obrigatório)<input name="motivo" required minlength="5" maxlength="200" class="input" placeholder="Ex.: esqueceu de bater a saída; tablet fora do ar"></label>
      <p class="text-xs text-ink/70">O registro original continua guardado e visível. Esta edição fica registrada com o seu nome e a hora.</p>
      <div class="flex gap-3 justify-end"><button type="button" data-fechar="dE" class="btn-alt">Cancelar</button><button class="btn">Salvar edição</button></div></form></dialog>
  </div>`;
  const raiz = el.querySelector("#raiz"), corpo = raiz.querySelector("#corpo"), dF = raiz.querySelector("#dF"), fF = raiz.querySelector("#fF"), dE = raiz.querySelector("#dE"), fE = raiz.querySelector("#fE"), dFo = raiz.querySelector("#dFo"), fFo = raiz.querySelector("#fFo");
  const ABAS = [["hoje", "Hoje"], ["registros", "Espelho de ponto"], ["escala", "Escala"], ["freq", "Frequência"], ["ajustes", "Ajustes"], ["fichas", "Funcionários"]];
  aba = abaInicial("equipe", ABAS.map((x) => x[0]), aba);
  const rosto = (id) => consent[id]?.cadastrada ? `<span class="tag ok">cadastrado</span>${admin ? ` <button class="btn-alt" data-act="resetRosto" data-id="${id}">Redefinir</button>` : ""}` : '<span class="tag bad">pendente</span>';
  // marca registros feitos só com senha (sem rosto) e mostra o link da foto de evidência
  const rotuloReg = (r) => horaFortaleza(r.ms) + (r.origem === "ajuste" ? "*" : "")
    + (r.incluido ? ` <span class="tag" title="Incluído por ${esc(r.editadoPorNome || "")}: ${esc(r.motivoEdicao || "")}">incluído</span>` : r.editado ? ` <span class="tag" title="Original: ${horaFortaleza(r.msOriginal)}. Alterado por ${esc(r.editadoPorNome || "")}: ${esc(r.motivoEdicao || "")}">editado (era ${horaFortaleza(r.msOriginal)})</span>` : "")
    + (admin && r.id ? ` <button class="btn-alt" style="padding:2px 8px;min-height:0;font-size:.75rem" data-act="editReg" data-uid="${r.uid || ""}" data-rid="${esc(r.id)}">editar</button>` : "") + (r.verificacao === "senha" ? ' <span class="tag bad" title="Registrado só com senha, sem reconhecimento facial">sem facial</span>' : "")
    + (r.foto ? ` <a class="underline text-brand-dark" href="${esc(r.foto)}" target="_blank" rel="noopener">foto</a>` : "");
  const pendentes = () => ajustes.filter((a) => a.status === "pendente").length;

  function montar() {
    raiz.querySelector("#abas").innerHTML = ABAS.map(([k, l]) => `<button class="btn-alt ${aba === k ? "on" : ""}" data-aba="${k}">${l}${k === "ajustes" && pendentes() ? ` (${pendentes()})` : ""}</button>`).join("");
    atualizar();
  }
  const atualizar = () => ({ hoje: vHoje, registros: vRegistros, escala: vEscala, freq: vFreq, ajustes: vAjustes, fichas: vFichas }[aba] || vHoje)();

  // ---------- Hoje ----------
  function vHoje() {
    const agora = Date.now();
    corpo.innerHTML = !equipe.length ? '<div class="card">Nenhum funcionário ativo. Cadastre em Usuários.</div>' : `<div class="card"><table>
      <tr><th>Funcionário</th><th>Situação</th><th>Último registro</th><th>Turno</th></tr>
      ${equipe.map((m) => {
        const r = efetivos(m.uid), ult = r[r.length - 1], sit = situacao(ult, agora), t = agruparTurnos(r).slice(-1)[0];
        const [cls, rot] = SIT[sit];
        return `<tr><td><b>${esc(m.nome)}</b><br><small class="text-ink/70">${m.papel === "gerente" ? "Gerente" : "Funcionário"}</small></td><td><span class="tag ${cls}">${rot}</span></td>
          <td>${ult ? `${TIPOS_PONTO[ult.tipo]} às ${horaFortaleza(ult.ms)}` : "—"}</td><td>${t?.aberto ? `desde ${horaFortaleza(t.inicio)}` : t && !t.incompleto ? fmtHoras(t.segundos) : "—"}</td></tr>`;
      }).join("")}</table></div>
      <p class="text-xs text-ink/70 mt-2">Os horários vêm do relógio do servidor, não do celular do funcionário.</p>`;
  }

  // ---------- Edições (só sócios) ----------
  const edsDe = (id) => edicoes.filter((e) => e.uid === id).map((e) => ({ ...e, ms: e.em?.toMillis?.() ?? 0, emNovo: e.emNovo?.toMillis?.() ?? null }));
  const efetivos = (id) => aplicarEdicoes((reg[id] || []).map((r) => ({ ...r, uid: id })), edsDe(id)).efetivos.map((r) => ({ ...r, uid: id }));
  const anuladosDe = (id) => aplicarEdicoes((reg[id] || []).map((r) => ({ ...r, uid: id })), edsDe(id)).anulados;
  const dtLocal = (ms) => { const d = diaFortaleza(ms); return [d, horaFortaleza(ms)]; };
  function abrirEdicao(id, rid) {
    const m = equipe.find((x) => x.uid === id); if (!m) return;
    const r = rid ? efetivos(id).find((x) => x.id === rid) : null;
    editReg = { uid: id, rid: rid || null, nome: m.nome, r };
    raiz.querySelector("#tE").textContent = r ? `Editar registro · ${m.nome}` : `Incluir registro · ${m.nome}`;
    raiz.querySelector("#pE").textContent = r ? `${TIPOS_PONTO[r.tipo]} em ${fmtDia(diaFortaleza(r.ms))} às ${horaFortaleza(r.ms)}${r.msOriginal ? ` (original: ${horaFortaleza(r.msOriginal)})` : ""}` : "Para quando a pessoa não conseguiu bater o ponto.";
    fE.reset(); const x = fE.elements, [d, h] = dtLocal(r ? r.ms : Date.now());
    x.dia.value = d; x.dia.max = diaFortaleza(Date.now()); x.hora.value = h; if (r) x.tipo.value = r.tipo;
    x.acao.disabled = !r; if (!r) x.acao.value = "alterar";
    fE.querySelectorAll("[data-so]").forEach((n) => { n.style.display = ""; });
    dE.showModal();
  }
  async function salvarEdicao() {
    const d = Object.fromEntries(new FormData(fE)), acao = editReg.rid ? d.acao : "incluir";
    const emNovo = acao === "anular" ? null : Date.parse(`${d.dia}T${d.hora}:00-03:00`);
    const er = validarEdicao({ acao, emNovo, motivo: d.motivo }, Date.now()); if (er) return toast(er);
    const dados = { uid: editReg.uid, nome: editReg.nome, acao, motivo: d.motivo.trim(), porUid: uid, porNome: perfil.nome, em: serverTimestamp() };
    if (acao !== "incluir") dados.registroId = editReg.rid;
    if (acao !== "anular") { dados.tipo = d.tipo; dados.emNovo = Timestamp.fromMillis(emNovo); }
    if (acao !== "incluir" && editReg.r) { dados.emOriginal = Timestamp.fromMillis(editReg.r.msOriginal ?? editReg.r.ms); dados.tipoOriginal = editReg.r.tipoOriginal ?? editReg.r.tipo; }
    await addDoc(collection(db, "ponto_edicoes"), dados);
    await auditar(perfil, "ponto_edicao_" + acao, `${editReg.nome}: ${d.motivo.trim()}`);
    dE.close(); toast("Edição registrada. O original foi preservado.");
  }
  function vAlteracoes() {
    const l = [...edicoes].sort((a, b) => (b.em?.seconds || 0) - (a.em?.seconds || 0));
    return `<div class="card mt-4"><h3 class="h2 mb-2">Histórico de alterações de horário</h3>${!l.length ? '<p class="text-ink/70">Nenhuma alteração feita.</p>' : `<table><tr><th>Quando</th><th>Quem</th><th>Funcionário</th><th>O que mudou</th><th>Motivo</th></tr>${l.slice(0, 60).map((e) => {
      const t = (e.em?.toMillis?.() ?? Date.now()), orig = e.emOriginal ? `${TIPOS_PONTO[e.tipoOriginal] || ""} ${fmtDia(diaFortaleza(e.emOriginal.toMillis()))} ${horaFortaleza(e.emOriginal.toMillis())}` : "";
      const novo = e.emNovo ? `${TIPOS_PONTO[e.tipo]} ${fmtDia(diaFortaleza(e.emNovo.toMillis()))} ${horaFortaleza(e.emNovo.toMillis())}` : "";
      return `<tr><td>${fmtDia(diaFortaleza(t))} ${horaFortaleza(t)}</td><td>${esc(e.porNome)}</td><td>${esc(e.nome)}</td><td><b>${ACOES_EDICAO[e.acao]}</b>${orig ? `<br><small>de: ${orig}</small>` : ""}${novo ? `<br><small>para: ${novo}</small>` : ""}</td><td>${esc(e.motivo)}</td></tr>`; }).join("")}</table>`}</div>`;
  }

  // ---------- Escala e frequência ----------
  const folgasDe = (id) => folgas.filter((f) => f.uid === id);
  function vEscala() {
    const dias = semana(semRef), hoje = diaFortaleza(Date.now());
    corpo.innerHTML = `<div class="flex flex-wrap items-center gap-3 mb-4 no-print"><button class="btn-alt" data-act="semAnt">← Anterior</button><b>${fmtDia(dias[0])} a ${fmtDia(dias[6])}</b><button class="btn-alt" data-act="semProx">Próxima →</button><button class="btn-alt" data-act="semHoje">Hoje</button><span class="flex-1"></span>${admin ? '<button class="btn" data-act="novaFolga">+ Folga / dia extra</button>' : ""}</div>
      <div class="card"><table><tr><th>Funcionário</th>${dias.map((d) => `<th ${d === hoje ? 'style="background:rgba(234,104,29,.18)"' : ""}>${DIAS[diaSemana(d)]}<br><small>${d.slice(8)}/${d.slice(5, 7)}</small></th>`).join("")}</tr>
      ${equipe.map((m) => `<tr><td><b>${esc(m.nome)}</b></td>${dias.map((d) => {
        const p = previstoNoDia(fichas[m.uid] || {}, folgasDe(m.uid), d), fo = folgasDe(m.uid).find((x) => x.data === d);
        const x = p.trabalha ? `${p.entrada}–${p.saida}${p.extra ? '<br><span class="tag">extra</span>' : ""}` : p.folga ? `<span class="tag bad">${TIPOS_FOLGA[p.folga]}</span>` : p.semEscala ? '<span class="text-ink/50">sem escala</span>' : '<span class="text-ink/50">folga</span>';
        return `<td>${x}${admin && fo ? ` <button class="btn-alt" style="padding:0 8px;min-height:24px;font-size:.75rem" data-act="delFolga" data-id="${fo.id}" aria-label="Remover">×</button>` : ""}</td>`; }).join("")}</tr>`).join("")}</table></div>
      <p class="text-xs text-ink/70 mt-3">A escala semanal vem da ficha de cada funcionário (dias e horário). Para mudar, edite em Funcionários. Folgas, atestados, férias e dias extras são lançados aqui.</p>`;
  }
  function vFreq() {
    const agora = Date.now();
    const linhas = equipe.filter((m) => !fFunc || m.uid === fFunc).map((m) => ({ m, ...analisarMes({ ficha: fichas[m.uid] || {}, folgas: folgasDe(m.uid), turnos: agruparTurnos(efetivos(m.uid)), mes, agoraMs: agora }) }));
    const ROT = { falta: ["bad", "Falta"], atraso: ["bad", "Atraso"], nao_chegou: ["bad", "Não chegou"] };
    corpo.innerHTML = `<div class="flex flex-wrap items-end gap-3 mb-4 no-print"><label>Mês<input id="mes" type="month" class="input" value="${mes}" max="${mesAtual()}" style="margin:0"></label>
        <label>Funcionário<select id="ff" class="input" style="margin:0;width:auto"><option value="">Todos</option>${equipe.map((m) => `<option value="${m.uid}" ${fFunc === m.uid ? "selected" : ""}>${esc(m.nome)}</option>`).join("")}</select></label></div>
      <div class="card"><table><tr><th>Funcionário</th><th>Dias previstos</th><th>Presentes</th><th>Faltas</th><th>Atrasos</th><th>Horas extras</th><th>Folgas</th></tr>
      ${linhas.map(({ m, tot }) => `<tr><td><b>${esc(m.nome)}</b>${tot.previstos === 0 && !tot.presentes ? '<br><small class="text-ink/70">sem escala na ficha</small>' : ""}</td><td>${tot.previstos}</td><td>${tot.presentes}</td><td>${tot.faltas ? `<span class="tag bad">${tot.faltas}</span>` : 0}</td>
        <td>${tot.atrasos ? `<span class="tag bad">${tot.atrasos}</span> ${fmtMin(tot.atrasoMin)}` : 0}</td><td>${tot.extraMin ? fmtMin(tot.extraMin) : "—"}</td><td>${tot.folgas}</td></tr>`).join("")}</table></div>
      ${linhas.map(({ m, dias }) => { const oc = dias.filter((x) => ROT[x.status] || x.extraMin); return oc.length ? `<div class="card mt-4"><h3 class="h2 mb-2">${esc(m.nome)}: ocorrências</h3><ul class="space-y-1">${oc.map((x) => `<li class="flex flex-wrap gap-3"><span class="tag">${fmtDia(x.dia)}</span>${ROT[x.status] ? `<span class="tag ${ROT[x.status][0]}">${ROT[x.status][1]}${x.atrasoMin ? ` ${x.atrasoMin} min` : ""}</span>` : ""}${x.extraMin ? `<span class="tag ok">extra ${fmtMin(x.extraMin)}</span>` : ""}<span class="text-ink/70 text-sm">previsto ${x.previstoEntrada}–${x.previstoSaida}</span></li>`).join("")}</ul></div>` : ""; }).join("")}
      <p class="text-xs text-ink/70 mt-3">Tolerância de 10 min para atraso e 15 min para hora extra. Faltas contam só em dias previstos na escala, sem folga lançada. Usa os horários já ajustados pelos sócios.</p>`;
  }

  // ---------- Espelho de ponto ----------
  function linhasEspelho() {
    const ini = inicioMesMs(mes), fim = fimMesMs(mes), out = [];
    for (const m of equipe.filter((x) => !fFunc || x.uid === fFunc)) {
      const ts = agruparTurnos(efetivos(m.uid)).filter((t) => { const k = t.inicio ?? t.regs[0].ms; return k >= ini && k < fim; });
      out.push({ m, ts, total: totalSegundos(ts), dias: ts.filter((t) => !t.incompleto).length, inc: ts.filter((t) => t.incompleto).length });
    }
    return out;
  }
  function vRegistros() {
    const l = linhasEspelho();
    corpo.innerHTML = `<div class="flex flex-wrap items-end gap-3 mb-4 no-print">
        <label>Mês<input id="mes" type="month" class="input" value="${mes}" min="${diaFortaleza(Date.now() - 1830 * 864e5).slice(0, 7)}" max="${mesAtual()}" style="margin:0"></label>
        <label>Funcionário<select id="ff" class="input" style="margin:0;width:auto"><option value="">Todos</option>${equipe.map((m) => `<option value="${m.uid}" ${fFunc === m.uid ? "selected" : ""}>${esc(m.nome)}</option>`).join("")}</select></label>
        <span class="flex-1"></span><button class="btn-alt" data-act="csv">Exportar CSV</button><button class="btn-alt" data-act="imprimir">Imprimir / PDF</button></div>
      ${l.map(({ m, ts, total, dias, inc }) => `<div class="card mb-4"><div class="flex flex-wrap items-center gap-3"><h3 class="h2 flex-1">${esc(m.nome)}</h3>
          ${admin ? `<button class="btn-alt" data-act="incluirReg" data-uid="${m.uid}">+ Incluir registro</button>` : ""}<span class="tag">${fmtHoras(total)} em ${dias} dias</span>${inc ? `<span class="tag bad">${inc} incompleto(s)</span>` : ""}</div>
        ${ts.length ? `<table><tr><th>Dia</th><th>Registros</th><th>Total</th></tr>${[...ts].sort((a, b) => b.dia.localeCompare(a.dia)).map((t) => `<tr><td>${fmtDia(t.dia)}</td>
          <td>${t.regs.map(rotuloReg).join(" · ")}</td>
          <td>${t.incompleto ? '<span class="tag bad">Incompleto</span>' : fmtHoras(t.segundos)}</td></tr>`).join("")}</table>` : '<p class="text-ink/70 mt-2">Sem registros neste mês.</p>'}</div>`).join("")}
      <p class="text-xs text-ink/70">* registro lançado por ajuste aprovado. O turno conta no dia em que começou, mesmo que termine depois da meia-noite. Histórico guardado por 5 anos: escolha qualquer mês acima.</p>${vAlteracoes()}`;
  }
  function exportarCSV() {
    const cab = ["Funcionário", "Dia", "Registros", "Total (horas)", "Situação"];
    const linhas = linhasEspelho().flatMap(({ m, ts }) => ts.map((t) => [m.nome, t.dia, t.regs.map((r) => `${TIPOS_PONTO[r.tipo]} ${horaFortaleza(r.ms)}${r.origem === "ajuste" ? "*" : ""}${r.verificacao === "senha" ? " (sem facial)" : ""}${r.editado ? ` (editado; original ${r.msOriginal ? horaFortaleza(r.msOriginal) : "inclusão"})` : ""}`).join(" | "),
      t.segundos == null ? "" : String(Math.round(t.segundos / 36) / 100).replace(".", ","), t.incompleto ? "incompleto" : "ok"].map(csvCel).join(";")));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + [cab.map(csvCel).join(";"), ...linhas].join("\r\n")], { type: "text/csv" }));
    a.download = `espelho-de-ponto-${mes}.csv`; a.click();
  }

  // ---------- Ajustes ----------
  function vAjustes() {
    const l = [...ajustes].sort((a, b) => (b.criadoEm?.seconds || 0) - (a.criadoEm?.seconds || 0));
    corpo.innerHTML = !l.length ? '<div class="card">Nenhum pedido de ajuste.</div>' : l.map((a) => {
      const [cls, rot] = ST_AJ[a.status] || ["", a.status], proprio = a.uid === uid;
      return `<div class="card mb-4"><div class="flex items-start gap-3"><h3 class="h2 flex-1">${esc(a.nome)}: ${TIPOS_PONTO[a.tipo]}</h3><span class="tag ${cls}">${rot}</span></div>
        <p class="mt-1"><b>${fmtDia(a.dia)} às ${horaFortaleza(a.em.toMillis())}</b></p><p class="text-ink/70">${esc(a.justificativa)}</p>
        ${a.status === "pendente" ? `<div class="flex flex-wrap gap-3 mt-4">${proprio ? '<span class="tag">Precisa ser aprovado por um sócio</span>'
          : (admin ? `<button class="btn" data-act="aprovar" data-id="${a.id}">Aprovar</button><button class="btn-alt" data-act="recusar" data-id="${a.id}">Recusar</button>` : '<span class="tag">Só os sócios aprovam</span>')}</div>`
          : `<p class="text-xs text-ink/70 mt-2">${rot} por ${esc(a.decididoPorNome || "")}</p>`}</div>`;
    }).join("");
  }
  async function decidir(a, aprovar) {
    const ref = doc(db, "ajustes_ponto", a.id);
    await runTransaction(db, async (tx) => {
      if ((await tx.get(ref)).data().status !== "pendente") throw new Error("JA_FEITO");
      tx.update(ref, { status: aprovar ? "aprovado" : "recusado", decididoPor: uid, decididoPorNome: perfil.nome, decididoEm: serverTimestamp() });
      if (aprovar) tx.set(doc(db, "ponto", a.uid, "registros", "aj_" + a.id), {
        tipo: a.tipo, em: a.em, origem: "ajuste", ajusteId: a.id, aprovadoPor: uid, aprovadoPorNome: perfil.nome, justificativa: a.justificativa, por: a.uid, porNome: a.nome
      });
    });
    await auditar(perfil, aprovar ? "ponto_ajuste_aprovado" : "ponto_ajuste_recusado", `${a.nome}: ${TIPOS_PONTO[a.tipo]} em ${a.dia} ${horaFortaleza(a.em.toMillis())}`);
    toast(aprovar ? "Ajuste aprovado e lançado no ponto." : "Pedido recusado.");
  }

  // ---------- Fichas ----------
  function vFichas() {
    vFichas0();
    if (admin) corpo.insertAdjacentHTML("afterbegin", `<div class="card mb-4"><div class="flex flex-wrap items-center gap-3"><div class="flex-1"><h3 class="h2">Ponto pelo celular</h3><p class="text-sm text-ink/70">${cfgPonto.permitirCelular === false ? "Bloqueado: o ponto só vale no tablet da entrada." : "Permitido: a equipe também pode bater ponto pelo Portal, no celular."}</p></div>
      <button class="btn-alt" data-act="pontoCel">${cfgPonto.permitirCelular === false ? "Permitir de novo" : "Bloquear (só tablet)"}</button></div></div>`);
  }
  function vFichas0() {
    corpo.innerHTML = !equipe.length ? '<div class="card">Nenhum funcionário ativo.</div>' : `<div class="card"><table><tr><th>Nome</th><th>Cargo</th><th>Telefone</th><th>Horário</th><th>Jornada</th><th>Admissão</th><th>Rosto</th>${admin ? "<th></th>" : ""}</tr>
      ${equipe.map((m) => { const f = fichas[m.uid] || {}; return `<tr><td><b>${esc(m.nome)}</b><br><small class="text-ink/70">${esc(m.email || "")}</small></td><td>${esc(f.cargo || "—")}</td>
        <td>${f.telefone ? `<a class="underline text-brand-dark" href="https://wa.me/${f.telefone.replace(/\D/g, "").length <= 11 ? "55" : ""}${f.telefone.replace(/\D/g, "")}" target="_blank" rel="noopener">${esc(f.telefone)}</a>` : "—"}</td>
        <td>${f.horaEntrada && f.horaSaida ? `${f.horaEntrada} às ${f.horaSaida}` : "—"}${(f.dias || []).length ? `<br><small class="text-ink/70">${f.dias.map((d) => DIAS[d]).join(", ")}</small>` : ""}</td><td>${f.jornada ? f.jornada + " h/dia" : "—"}</td><td>${f.admissao ? fmtDia(f.admissao) : "—"}</td>
        <td>${rosto(m.uid)}</td>${admin ? `<td><button class="btn-alt" data-act="editF" data-id="${m.uid}">Editar</button></td>` : ""}</tr>`; }).join("")}</table></div>`;
  }
  function abrirFicha(m) {
    editando = m; raiz.querySelector("#tF").textContent = `Ficha · ${m.nome}`;
    fF.reset(); const f = fichas[m.uid] || {}, x = fF.elements;
    x.cargo.value = f.cargo || ""; x.telefone.value = f.telefone || ""; x.admissao.value = f.admissao || ""; x.jornada.value = f.jornada ? String(f.jornada).replace(".", ",") : ""; x.obs.value = f.obs || ""; x.horaEntrada.value = f.horaEntrada || ""; x.horaSaida.value = f.horaSaida || ""; fF.querySelectorAll('[name="dias"]').forEach((c) => { c.checked = (f.dias || []).includes(Number(c.value)); });
    dF.showModal();
  }

  // ---------- eventos ----------
  raiz.addEventListener("click", async (e) => {
    const ab = e.target.closest("[data-aba]");
    if (ab) { aba = ab.dataset.aba; if (aba === "hoje" && mes !== mesAtual()) { mes = mesAtual(); assinar(); } return montar(); }
    const fc = e.target.closest("[data-fechar]");
    if (fc) return raiz.querySelector("#" + fc.dataset.fechar).close();
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const a = b.dataset.act, aj = ajustes.find((x) => x.id === b.dataset.id);
    b.disabled = true;
    try {
      if (a === "aprovar") await decidir(aj, true);
      else if (a === "recusar") { if (confirm(`Recusar o pedido de ${aj.nome}?`)) await decidir(aj, false); }
      else if (a === "resetRosto") { const nm = equipe.find((m) => m.uid === b.dataset.id)?.nome; if (confirm(`Redefinir o rosto de ${nm}? O modelo será apagado e ele cadastra de novo no tablet (com novo aceite do termo).`)) { await deleteDoc(doc(db, "biometria", b.dataset.id)); await updateDoc(doc(db, "consentimentos", b.dataset.id), { cadastrada: false, resetadoPor: uid, resetadoEm: serverTimestamp() }); await auditar(perfil, "rosto_redefinido", nm); toast("Rosto apagado. Peça para a pessoa cadastrar no tablet."); } }
      else if (a === "pontoCel") { const novo = cfgPonto.permitirCelular === false; await setDoc(doc(db, "config", "ponto"), { permitirCelular: novo }, { merge: true }); await auditar(perfil, "ponto_celular", novo ? "permitido" : "bloqueado (só tablet)"); }
      else if (a === "editF") abrirFicha(equipe.find((m) => m.uid === b.dataset.id));
      else if (a === "editReg") abrirEdicao(b.dataset.uid, b.dataset.rid);
      else if (a === "incluirReg") abrirEdicao(b.dataset.uid, null);
      else if (a === "semAnt") { semRef = somaDias(semRef, -7); vEscala(); }
      else if (a === "semProx") { semRef = somaDias(semRef, 7); vEscala(); }
      else if (a === "semHoje") { semRef = diaFortaleza(Date.now()); vEscala(); }
      else if (a === "novaFolga") { fFo.reset(); fFo.elements.data.value = diaFortaleza(Date.now()); dFo.showModal(); }
      else if (a === "delFolga") { const f = folgas.find((x) => x.id === b.dataset.id); if (f && confirm(`Remover ${TIPOS_FOLGA[f.tipo]} de ${f.nome} em ${fmtDia(f.data)}?`)) { await deleteDoc(doc(db, "folgas", f.id)); await auditar(perfil, "folga_removida", `${f.nome} ${f.data}`); } }
      else if (a === "csv") exportarCSV();
      else if (a === "imprimir") window.print();
    } catch (err) { erro(err); } finally { b.disabled = false; }
  });
  raiz.addEventListener("change", (e) => {
    if (e.target.name === "acao" && e.target.form?.id === "fE") fE.querySelectorAll("[data-so]").forEach((n) => { n.style.display = e.target.value === "anular" ? "none" : ""; });
    if (e.target.id === "mes" && e.target.value) { mes = e.target.value; assinar(); atualizar(); }
    else if (e.target.id === "ff") { fFunc = e.target.value; atualizar(); }
  });
  raiz.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (e.target.id === "fE") { const bt = fE.querySelector(".btn"); bt.disabled = true; try { await salvarEdicao(); } catch (err) { erro(err); } finally { bt.disabled = false; } return; }
    if (e.target.id === "fFo") {
      const d = Object.fromEntries(new FormData(fFo)), m = equipe.find((x) => x.uid === d.uid);
      try { await setDoc(doc(db, "folgas", `${d.uid}_${d.data}`), { uid: d.uid, nome: m.nome, data: d.data, tipo: d.tipo, obs: d.obs.trim(), criadoPor: uid, criadoPorNome: perfil.nome, criadoEm: serverTimestamp() }); await auditar(perfil, "folga_lancada", `${m.nome}: ${TIPOS_FOLGA[d.tipo]} em ${d.data}`); dFo.close(); toast("Lançado."); } catch (err) { erro(err); }
      return;
    }
    if (e.target.id !== "fF") return;
    const d = Object.fromEntries(new FormData(fF)), j = d.jornada ? Number(String(d.jornada).replace(",", ".")) : null;
    if (j !== null && !(j > 0 && j <= 24)) return toast("Jornada inválida (de 1 a 24 horas).");
    try {
      if (!!d.horaEntrada !== !!d.horaSaida) return toast("Informe o horário de entrada e também o de saída.");
      await setDoc(doc(db, "funcionarios", editando.uid), { horaEntrada: d.horaEntrada || "", horaSaida: d.horaSaida || "", dias: [...fF.querySelectorAll('[name="dias"]:checked')].map((c) => Number(c.value)), cargo: d.cargo.trim(), telefone: d.telefone.trim(), admissao: d.admissao || "", jornada: j, obs: d.obs.trim(), atualizadoEm: serverTimestamp() }, { merge: true });
      await auditar(perfil, "ficha_funcionario_salva", editando.nome);
      dF.close(); toast("Ficha salva.");
    } catch (err) { erro(err); }
  });

  // ---------- dados em tempo real ----------
  function assinar() {
    subs.splice(0).forEach((u) => u());
    const de = Timestamp.fromMillis(inicioMesMs(mes) - 2 * 864e5);
    equipe.forEach((m) => subs.push(onSnapshot(query(collection(db, "ponto", m.uid, "registros"), where("em", ">=", de), orderBy("em")),
      (s) => { reg[m.uid] = s.docs.map((d) => { const x = d.data({ serverTimestamps: "estimate" }); return { id: d.id, ...x, ms: x.em.toMillis() }; }); atualizar(); }, erro)));
  }
  assinar();
  const ver = (s) => s.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }));
  const outras = [
    onSnapshot(collection(db, "ajustes_ponto"), (s) => { ajustes = ver(s); montar(); }, erro),
    onSnapshot(doc(db, "config", "ponto"), (s) => { cfgPonto = s.exists() ? s.data() : {}; if (aba === "fichas") vFichas(); }, erro),
    onSnapshot(collection(db, "folgas"), (s) => { folgas = ver(s); if (aba === "escala" || aba === "freq") atualizar(); }, erro),
    onSnapshot(collection(db, "ponto_edicoes"), (s) => { edicoes = ver(s); atualizar(); }, erro),
    onSnapshot(collection(db, "consentimentos"), (s) => { consent = {}; s.docs.forEach((d) => { consent[d.id] = d.data(); }); if (aba === "fichas") vFichas(); }, erro),
    onSnapshot(collection(db, "funcionarios"), (s) => { fichas = {}; s.docs.forEach((d) => { fichas[d.id] = d.data(); }); if (["fichas", "escala", "freq"].includes(aba)) atualizar(); }, erro)
  ];
  const relogio = setInterval(() => { if (aba === "hoje") vHoje(); }, 60000);
  montar();
  return () => { clearInterval(relogio); subs.forEach((u) => u()); outras.forEach((u) => u()); };
}
