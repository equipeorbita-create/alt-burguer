import { icone } from "../core/icones.js";
import { db } from "../firebase.js";
import { esc, PAPEIS, hojeISO, fmtDia, brl, toast } from "../util.js";
import { resumo } from "../core/financas.js";
import { carregarEntradas } from "../core/caixa-dados.js";
import { estoqueDe, diasAte } from "../core/estoque-calc.js";
import { somaDias } from "../core/rotinas.js";
import { sugerirCompras, pratosAcima } from "../core/compras-sugeridas.js";
import { carregarEquipe } from "../core/equipe.js";
import { agruparTurnos, diaFortaleza } from "../core/ponto.js";
import { aplicarEdicoes } from "../core/ponto-edicao.js";
import { analisarDia, msDe } from "../core/escala.js";
import { montarResumo } from "../core/resumo-dia.js";
import { ATALHOS, BLOCOS, aplicarConfig, listaParaEditar, mover, escolhidosDe } from "../core/inicio-config.js";
import { collection, getDocs, doc, getDoc, setDoc, deleteDoc, query, where, orderBy, limit, updateDoc, arrayUnion, Timestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const kpi = (rotulo, valor, dica = "") =>
  `<div class="card"><div class="text-ink/70 text-sm">${rotulo}</div>
   <div class="num mt-1">${valor}</div>
   ${dica ? `<div class="text-xs text-ink/70 mt-1">${dica}</div>` : ""}</div>`;

// Alertas que a pessoa ainda não confirmou ("Estou ciente")
async function alertasPendentes(perfil) {
  try {
    const s = await getDocs(collection(db, "comunicados"));
    return s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((c) => c.tipo === "alerta" && c.ativo !== false && !(c.cientes || []).includes(perfil.uid))
      .sort((a, b) => (b.criadoEm?.seconds || 0) - (a.criadoEm?.seconds || 0));
  } catch (e) { console.error(e); return []; }
}
const htmlAlertas = (l) => `<div id="alertasIni">${l.map((c) => `<div class="card mb-4" style="border-left:10px solid var(--orange)">
  <div class="flex items-start gap-3"><h3 class="h2 flex-1">${esc(c.titulo)}</h3><span class="tag ${c.nivel === "urgente" ? "bad" : ""}">${c.nivel === "urgente" ? "Urgente" : "Aviso"}</span></div>
  <p class="whitespace-pre-wrap mt-2">${esc(c.texto)}</p><button class="btn mt-3" data-ciente="${c.id}">Estou ciente</button></div>`).join("")}</div>`;
function ligarAlertas(el, perfil) {
  el.querySelector("#alertasIni")?.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-ciente]");
    if (!b) return;
    b.disabled = true;
    try { await updateDoc(doc(db, "comunicados", b.dataset.ciente), { cientes: arrayUnion(perfil.uid) }); b.closest(".card").remove(); toast("Ciência registrada."); }
    catch (err) { console.error(err); b.disabled = false; toast("Não foi possível registrar. Tente de novo."); }
  });
}
// Sócio vê todas as tarefas; os demais só as que são deles (as regras também garantem isso no servidor)
const tarefasDe = async (perfil) => (await getDocs(perfil.papel === "admin" ? collection(db, "tarefas") : query(collection(db, "tarefas"), where("responsaveis", "array-contains", perfil.uid))))
  .docs.map((d) => ({ id: d.id, ...d.data() }));
async function recebPendentes(perfil) {
  if (!(perfil.papel === "admin" || perfil.papel === "gerente" || perfil.conferente === true)) return 0;
  try { return (await getDocs(query(collection(db, "recebimentos"), where("status", "==", "pendente")))).size; } catch (e) { console.error(e); return 0; }
}
const avisoReceb = (n) => (n ? `<a class="card block mb-4" href="#/estoque" data-go="estoque:receb" style="border-left:10px solid var(--orange)"><h3 class="h2">${n} compra${n > 1 ? "s" : ""} aguardando conferência</h3><p class="text-ink/70 mt-1">Toque para conferir o que chegou.</p></a>` : "");

const LOCAL = (uid) => `alt_inicio_${uid}`;
const lerLocal = (uid) => { try { return JSON.parse(localStorage.getItem(LOCAL(uid)) || "null"); } catch (e) { return null; } };
const gravarLocal = (uid, v) => { try { v ? localStorage.setItem(LOCAL(uid), JSON.stringify(v)) : localStorage.removeItem(LOCAL(uid)); } catch (e) { /* sem armazenamento */ } };
const grade = (h) => `<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-4">${h}</div>`;

export async function render(el, { perfil }) {
  const uid = perfil.uid, hoje = hojeISO();
  const ctx = { papel: perfil.papel, conferente: perfil.conferente === true, iaLiberada: false };
  if (perfil.papel === "gerente") { try { const c = await getDoc(doc(db, "config", "assistente")); ctx.iaLiberada = c.exists() && c.data().gerente === true; } catch (e) { /* sem acesso */ } }
  let salvo = lerLocal(uid);
  try { const s = await getDoc(doc(db, "preferencias", uid)); if (s.exists()) { salvo = s.data(); gravarLocal(uid, salvo); } } catch (e) { /* offline: usa o local */ }
  let cfg = aplicarConfig(salvo, ctx);

  // ---- dados dos blocos (cada um só é buscado se o bloco estiver na tela; guardado na memória) ----
  const memo = {};
  const L = (k, f) => memo[k] || (memo[k] = f().catch((e) => { console.error(e); return null; }));
  const pegar = (n) => L(n, async () => (await getDocs(collection(db, n))).docs.map((d) => ({ id: d.id, ...d.data() })));
  const D = {
    tarefas: () => L("tarefas", () => tarefasDe(perfil)), insumos: () => pegar("insumos"),
    lotes: () => L("lotes", async () => (await getDocs(query(collection(db, "lotes"), where("qtdAtual", ">", 0)))).docs.map((d) => ({ id: d.id, ...d.data() })))
  };
  const ERR = '<div class="card mb-4 text-ink/70">Não foi possível carregar este bloco.</div>';

  // ---- ponto de um dia (escala + registros + edições dos sócios) ----
  let equipePonto = null, resumoDia = "hoje", ultimoResumo = "";
  const analisePonto = (dia) => L("pt_" + dia, async () => {
    equipePonto = equipePonto || await carregarEquipe(perfil);
    const [fich, folg, eds] = await Promise.all([pegar("funcionarios"), pegar("folgas"), pegar("ponto_edicoes")]);
    const de = Timestamp.fromMillis(msDe(dia, "00:00") - 30 * 36e5), ate = Timestamp.fromMillis(msDe(dia, "00:00") + 54 * 36e5), agora = Date.now();
    return Promise.all(equipePonto.map(async (m) => {
      const rs = (await getDocs(query(collection(db, "ponto", m.uid, "registros"), where("em", ">=", de), where("em", "<", ate), orderBy("em")))).docs.map((d) => { const x = d.data({ serverTimestamps: "estimate" }); return { id: d.id, ...x, ms: x.em.toMillis() }; });
      const eds2 = (eds || []).filter((e) => e.uid === m.uid).map((e) => ({ ...e, ms: e.em?.toMillis?.() ?? 0, emNovo: e.emNovo?.toMillis?.() ?? null }));
      const turnos = agruparTurnos(aplicarEdicoes(rs, eds2).efetivos), ficha = (fich || []).find((f) => f.id === m.uid) || {};
      return { m, ...analisarDia({ ficha, folgas: (folg || []).filter((f) => f.uid === m.uid), turnos, dia, agoraMs: agora }), nome: m.nome };
    }));
  });

  const BL = {
    async pontohoje() {
      const r = await analisePonto(hoje); if (!r) return ERR;
      const f = (s) => r.filter((x) => x.status === s), em = r.filter((x) => ["ok", "atraso"].includes(x.status) && x.trabalhou);
      const lista = (t, l, cls) => l.length ? `<div class="mt-2"><span class="tag ${cls}">${t}</span> ${l.map((x) => `${esc(x.nome)}${x.atrasoMin ? ` (${x.atrasoMin} min)` : x.previstoEntrada && x.status !== "atraso" ? ` (previsto ${x.previstoEntrada})` : ""}`).join(", ")}</div>` : "";
      const vazio = !r.some((x) => !["sem_escala", "nao_escalado", "folga"].includes(x.status));
      return `<a class="card block mb-4" href="#/equipe" data-go="equipe:escala"><h2 class="h2 mb-1">Ponto de hoje</h2>${vazio ? '<p class="text-ink/70">Ninguém escalado para hoje (ou escala não cadastrada nas fichas).</p>' : `<p class="text-sm text-ink/70">${em.length} no trabalho de ${r.filter((x) => ["ok", "atraso", "nao_chegou", "falta", "aguardando"].includes(x.status)).length} escalados</p>`}
        ${lista("Ainda não chegou", f("nao_chegou"), "bad")}${lista("Faltou", f("falta"), "bad")}${lista("Atrasou", f("atraso"), "bad")}${lista("Aguardando horário", f("aguardando"), "")}${lista("De folga", f("folga"), "")}</a>`;
    },
    async resumo() {
      const dia = resumoDia === "ontem" ? somaDias(hoje, -1) : hoje, valores = perfil.papel === "admin";
      const [fe, pr, rx, tar, po, cp, ct] = await Promise.all([
        L("fe_" + dia, async () => { const s = await getDoc(doc(db, valores ? "fechamentos" : "fechamentos_status", dia)); return s.exists() ? s.data() : null; }),
        L("pr_" + dia, async () => (await getDocs(query(collection(db, "prejuizos"), where("data", "==", dia)))).docs.map((d) => d.data())),
        L("rx_" + dia, async () => (await getDocs(query(collection(db, "rotinas_exec"), where("data", "==", dia)))).docs.map((d) => d.data())),
        D.tarefas(), analisePonto(dia),
        valores ? L("cp_" + dia, async () => (await getDocs(query(collection(db, "compras"), where("data", "==", dia)))).docs.map((d) => d.data())) : [],
        valores ? L("contas", async () => (await getDocs(query(collection(db, "contas"), where("vencimento", "<=", somaDias(hoje, 7))))).docs.map((d) => d.data())) : []]);
      const r = montarResumo({ dia, fechamento: fe, prejuizos: pr || [], rotinasExec: rx || [], tarefas: tar || [], ponto: po || [], compras: cp || [], contas: ct || [] }, { valores, hoje });
      ultimoResumo = r.texto;
      return `<div class="card mb-4"><div class="flex flex-wrap items-center gap-3 mb-2"><h2 class="h2 flex-1">Resumo do dia ${fmtDia(dia)}</h2><button class="btn-alt ${resumoDia === "hoje" ? "on" : ""}" data-res="hoje">Hoje</button><button class="btn-alt ${resumoDia === "ontem" ? "on" : ""}" data-res="ontem">Ontem</button></div>
        ${r.secoes.map((s) => `<div class="mt-3"><div class="font-semibold">${esc(s.titulo)}</div><ul class="text-sm" style="list-style:disc;padding-left:1.2rem">${s.itens.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></div>`).join("")}
        <div class="flex flex-wrap gap-3 mt-4"><button class="btn" data-res="wa">Enviar pelo WhatsApp</button><button class="btn-alt" data-res="copia">Copiar texto</button></div></div>`;
    },
    async estoque() {
      const [ins, lot] = await Promise.all([D.insumos(), D.lotes()]); if (!ins || !lot) return ERR;
      const baixos = ins.filter((i) => i.ativo !== false && estoqueDe(lot, i.id) < i.estoqueMinimo).length, venc = lot.filter((l) => l.validade && diasAte(l.validade) <= 7).length;
      return grade(kpi("Estoque abaixo do mínimo", baixos, baixos ? "veja em Estoque" : "tudo certo") + kpi("Lotes vencendo (7 dias)", venc, venc ? "use primeiro (PEPS)" : "nenhum"));
    },
    async tarefas() {
      const tar = await D.tarefas(); if (!tar) return ERR;
      const ab = tar.filter((t) => t.status !== "concluido");
      return grade(kpi("Tarefas em aberto", ab.length) + kpi("Em andamento", tar.filter((t) => t.status === "andamento").length) + kpi("Atrasadas", ab.filter((t) => t.prazo && t.prazo < hoje).length, "passaram do prazo") + kpi("Pontos a melhorar", ab.filter((t) => t.tipo === "melhoria").length, "em aberto"));
    },
    async prazos() {
      const tar = await D.tarefas(); if (!tar) return ERR;
      const p = tar.filter((t) => t.status !== "concluido" && t.prazo).sort((a, b) => a.prazo.localeCompare(b.prazo)).slice(0, 6);
      return `<div class="card mb-4"><h2 class="h2 mb-2">Próximos prazos</h2>${p.length ? `<ul class="space-y-1">${p.map((t) => `<li class="flex flex-wrap gap-3"><span class="tag ${t.prazo < hoje ? "bad" : ""}">${fmtDia(t.prazo)}</span><span>${esc(t.titulo)}</span><span class="text-ink/70 text-sm">· ${esc(t.responsavel || "")}</span></li>`).join("")}</ul>` : '<p class="text-ink/70">Nenhuma tarefa com prazo.</p>'}<a class="underline text-brand-dark text-sm mt-3 inline-block" href="#/tarefas">Abrir tarefas</a></div>`;
    },
    async implantacao() {
      const tar = await D.tarefas(); if (!tar) return ERR;
      const impl = tar.filter((t) => t.tipo === "tarefa"), ok = impl.filter((t) => t.status === "concluido").length, pct = impl.length ? Math.round((ok / impl.length) * 100) : 0;
      return `<div class="card mb-4"><h2 class="h2 mb-2">Implantação</h2><div class="h-3 rounded-full bg-ink/10 overflow-hidden"><div class="h-full bg-brand" style="width:${pct}%"></div></div><p class="text-sm text-ink/70 mt-2">${pct}% concluído (${ok} de ${impl.length} tarefas)</p></div>`;
    },
    async prejuizos() {
      const s = await L("prej", async () => (await getDocs(query(collection(db, "prejuizos"), where("status", "==", "novo")))).docs.map((d) => d.data())); if (!s) return ERR;
      const n = s.filter((p) => !p.sem).length;
      return grade(`<a class="card block" href="#/rotinas" data-go="rotinas:prej"><div class="text-ink/70 text-sm">Prejuízos novos para ver</div><div class="num mt-1">${n}</div><div class="text-xs text-ink/70 mt-1">${n ? "toque para abrir" : "nenhum"}</div></a>`);
    },
    async compras() {
      const [ins, lot, cu] = await Promise.all([D.insumos(), D.lotes(), pegar("insumos_custos")]); if (!ins || !lot) return ERR;
      const itens = sugerirCompras({ insumos: ins, lotes: lot, compras: [], custos: Object.fromEntries((cu || []).map((c) => [c.id, c])) }).flatMap((g) => g.itens);
      return grade(`<a class="card block" href="#/estoque" data-go="estoque:lista"><div class="text-ink/70 text-sm">Itens a repor (lista de compras)</div><div class="num mt-1">${itens.length}</div><div class="text-xs text-ink/70 mt-1">${itens.length ? esc(itens.slice(0, 3).map((i) => i.nome).join(", ") + (itens.length > 3 ? "…" : "")) + " · toque para ver" : "estoque em dia"}</div></a>`);
    },
    async cmv() {
      const [ins, rec, cu, pr, cf] = await Promise.all([D.insumos(), pegar("receitas"), pegar("insumos_custos"), pegar("receitas_precos"), L("cfg", async () => { const x = await getDoc(doc(db, "config", "geral")); return x.exists() ? x.data() : {}; })]);
      if (!ins || !rec || !cu || !pr) return ERR;
      const l = pratosAcima({ insumos: ins, receitas: rec, custos: Object.fromEntries(cu.map((c) => [c.id, c])), precos: Object.fromEntries(pr.map((p) => [p.id, p])), cfg: cf || {} });
      return `<a class="card block mb-4" href="#/cardapio" ${l.length ? 'style="border-left:10px solid var(--orange)"' : ""}><h2 class="h2 mb-2">CMV: pratos acima da meta</h2>${l.length ? `<ul class="space-y-1">${l.slice(0, 5).map((p) => `<li class="flex flex-wrap gap-3"><span class="tag bad">${p.cmv.toFixed(1).replace(".", ",")}%</span><span>${esc(p.nome)}</span><span class="text-ink/70 text-sm">meta ${String(p.meta).replace(".", ",")}%${p.sugerido ? ` · sugerido ${brl(p.sugerido)}` : ""}</span></li>`).join("")}</ul>${l.length > 5 ? `<p class="text-sm text-ink/70 mt-2">e mais ${l.length - 5}…</p>` : ""}` : '<p class="text-ink/70">Todos os pratos com preço estão dentro da meta.</p>'}</a>`;
    },
    async caixa() {
      const [lan, c, ent] = await Promise.all([pegar("lancamentos"), L("cfg", async () => { const x = await getDoc(doc(db, "config", "geral")); return x.exists() ? x.data() : {}; }), L("ent", () => carregarEntradas())]); if (!lan) return ERR;
      const rs = resumo([...lan, ...(ent || [])], (c || {}).caixaInicial || 0);
      return grade(kpi("Saldo em caixa", brl(rs.caixa)) + kpi("Emprestado pelos sócios", brl(rs.devedorTotal), "saldo a devolver"));
    },
    async vendas() {
      const s = await L("fech", async () => (await getDocs(query(collection(db, "fechamentos"), orderBy("data", "desc"), limit(3)))).docs.map((d) => d.data())); if (!s) return ERR;
      const f = s.find((x) => x.status !== "reaberto"); if (!f) return grade(kpi("Vendas do último fechamento", "—", "nenhum dia fechado ainda"));
      return grade(kpi(`Vendas em ${fmtDia(f.data)}`, brl(f.totalBruto), `líquido ${brl(f.totalLiquido)}`) + kpi("Diferença no caixa", brl(f.diferenca), f.diferenca ? "veja as observações" : "conferiu"));
    },
    async contas() {
      const s = await L("contas", async () => (await getDocs(query(collection(db, "contas"), where("vencimento", "<=", somaDias(hoje, 7))))).docs.map((d) => d.data())); if (!s) return ERR;
      const ab = s.filter((c) => c.status !== "paga"), venc = ab.filter((c) => c.vencimento < hoje), prox = ab.filter((c) => c.vencimento >= hoje);
      return grade(`<a class="card block" href="#/contas"><div class="text-ink/70 text-sm">Contas vencidas</div><div class="num mt-1">${venc.length}</div><div class="text-xs text-ink/70 mt-1">${venc.length ? brl(venc.reduce((t, c) => t + c.valor, 0)) : "nenhuma"}</div></a>` + kpi("A vencer em 7 dias", prox.length, prox.length ? brl(prox.reduce((t, c) => t + c.valor, 0)) : "nenhuma"));
    },
    async reembolsos() { const r = await pegar("reembolsos"); if (!r) return ERR; return grade(kpi("Reembolsos em aberto", r.filter((x) => x.status === "pendente" || x.status === "aprovado").length, "aguardando aprovação ou pagamento")); },
    async orcamentos() {
      const [forn, orc] = await Promise.all([pegar("fornecedores"), pegar("orcamentos")]); if (!forn || !orc) return ERR;
      const g = new Map(); orc.forEach((o) => { const k = String(o.item || "").trim().toLowerCase(); if (!g.has(k)) g.set(k, []); g.get(k).push(o); });
      return grade(kpi("Fornecedores", forn.length) + kpi("Orçamentos sem escolha", [...g.values()].filter((x) => !x.some((o) => o.escolhido)).length, "itens aguardando decisão") + kpi("Total dos orçamentos escolhidos", brl(orc.filter((o) => o.escolhido).reduce((s, o) => s + o.valor, 0))));
    },
    async patrimonio() { const p = await pegar("patrimonio"); if (!p) return ERR; return grade(kpi("Patrimônio (valor atribuído)", brl(p.reduce((t, b) => t + b.valorAtribuido * b.quantidade, 0)), `${p.length} bens no inventário`)); }
  };

  // ---- tela ----
  el.innerHTML = `<div id="raiz"><div class="hero"><p class="flex-1 quem">Olá, <b>${esc(perfil.nome.split(" ")[0])}</b>! <span class="text-ink/70">Você entrou como ${esc(PAPEIS[perfil.papel] || perfil.papel)}.</span></p><button class="btn-alt" data-pers="abrir">Personalizar tela</button></div>
    <div id="avisos"></div><div id="atalhos"></div><div id="blocos"></div>
    <dialog id="dPers"><div id="persCorpo" style="min-width:min(92vw,34rem)"></div></dialog></div>`;
  const raiz = el.querySelector("#raiz"), dPers = raiz.querySelector("#dPers");

  function pintarAtalhos() {
    raiz.querySelector("#atalhos").innerHTML = cfg.atalhos.length ? `<div class="grid gap-3 grid-cols-2 md:grid-cols-3 lg:grid-cols-4 mb-5">${cfg.atalhos.map((k) => { const a = ATALHOS[k];
      return `<a class="card atalho" href="#/${a.rota}" data-go="${a.rota}:${a.aba || ""}"><span class="ic">${icone(k === "ponto" ? "equipe" : a.rota, 22)}</span><span><span class="h2 block">${esc(a.nome)}</span><span class="block text-sm text-ink/70 mt-1">${esc(a.dica)}</span></span></a>`; }).join("")}</div>`
      : '<div class="card mb-5 text-ink/70">Nenhum atalho escolhido. Toque em "Personalizar tela".</div>';
  }
  async function pintarBlocos() {
    const alvo = raiz.querySelector("#blocos"); alvo.innerHTML = cfg.blocos.length ? '<p class="text-ink/70">Carregando…</p>' : "";
    const html = await Promise.all(cfg.blocos.map((k) => BL[k]().catch((e) => { console.error(e); return ERR; })));
    if (raiz.isConnected) alvo.innerHTML = html.join("");
  }
  async function pintarAvisos() {
    const [al, n] = await Promise.all([alertasPendentes(perfil), recebPendentes(perfil)]);
    const a = raiz.querySelector("#avisos"); if (!a) return;
    a.innerHTML = htmlAlertas(al) + avisoReceb(n); ligarAlertas(raiz, perfil);
  }
  pintarAtalhos(); pintarAvisos(); pintarBlocos();

  // atalho com aba: avisa o módulo de destino qual aba abrir
  raiz.addEventListener("click", (e) => {
    const a = e.target.closest("[data-go]"); if (a) { const [r, ab] = a.dataset.go.split(":"); try { if (ab) sessionStorage.setItem("alt_aba", `${r}:${ab}`); } catch (er) { /* sem storage */ } return; }
    const rs = e.target.closest("[data-res]");
    if (rs) { const q = rs.dataset.res;
      if (q === "wa") window.open(`https://wa.me/?text=${encodeURIComponent(ultimoResumo)}`, "_blank", "noopener");
      else if (q === "copia") { navigator.clipboard.writeText(ultimoResumo).then(() => toast("Resumo copiado."), () => prompt("Copie o resumo:", ultimoResumo)); }
      else { resumoDia = q; pintarBlocos(); }
      return; }
    const p = e.target.closest("[data-pers]"); if (!p) return;
    const q = p.dataset.pers;
    if (q === "abrir") { ed.at = listaParaEditar(cfg.atalhos, ATALHOS, ctx); ed.bl = listaParaEditar(cfg.blocos, BLOCOS, ctx); pintarEditor(); dPers.showModal(); }
    else if (q === "fechar") dPers.close();
    else if (q === "salvar") salvar(false);
    else if (q === "padrao") salvar(true);
    else if (q === "sobe" || q === "desce") { const g = p.dataset.g, i = Number(p.dataset.i); ed[g] = mover(ed[g], i, q === "sobe" ? -1 : 1); pintarEditor(); }
  });
  raiz.addEventListener("change", (e) => { const c = e.target.closest("[data-chk]"); if (c) { ed[c.dataset.g][Number(c.dataset.i)].on = c.checked; } });

  const ed = { at: [], bl: [] };
  function linhas(g, cat) {
    return ed[g].map((x, i) => `<div class="flex items-center gap-2 py-1 border-b border-ink/10"><label class="flex items-center gap-3 flex-1" style="font-size:1rem;color:inherit"><input type="checkbox" data-chk data-g="${g}" data-i="${i}" ${x.on ? "checked" : ""}> ${esc(cat[x.id].nome)}</label>
      ${x.on ? `<button type="button" class="btn-alt" style="min-height:40px;padding:0 12px" data-pers="sobe" data-g="${g}" data-i="${i}" aria-label="Subir">↑</button><button type="button" class="btn-alt" style="min-height:40px;padding:0 12px" data-pers="desce" data-g="${g}" data-i="${i}" aria-label="Descer">↓</button>` : ""}</div>`).join("");
  }
  function pintarEditor() {
    raiz.querySelector("#persCorpo").innerHTML = `<h2 class="h2 mb-1">Personalizar tela inicial</h2><p class="text-sm text-ink/70 mb-3">Marque o que quer ver e use as setas para mudar a ordem. Vale só para você.</p>
      <h3 class="font-semibold mt-3">Atalhos (botões grandes)</h3>${linhas("at", ATALHOS)}<h3 class="font-semibold mt-4">Blocos de informação</h3>${ed.bl.length ? linhas("bl", BLOCOS) : '<p class="text-sm text-ink/70">Nenhum bloco disponível para o seu perfil.</p>'}
      <div class="flex flex-wrap gap-3 justify-end mt-5"><button type="button" class="btn-alt" data-pers="padrao">Voltar ao padrão</button><button type="button" class="btn-alt" data-pers="fechar">Cancelar</button><button type="button" class="btn" data-pers="salvar">Salvar</button></div>`;
  }
  async function salvar(padrao) {
    const novo = padrao ? null : { atalhos: escolhidosDe(ed.at), blocos: escolhidosDe(ed.bl) };
    gravarLocal(uid, novo);
    if (navigator.onLine) { try { if (novo) await setDoc(doc(db, "preferencias", uid), novo); else await deleteDoc(doc(db, "preferencias", uid)); } catch (e) { console.error(e); toast("Salvo só neste aparelho (não foi possível salvar na nuvem)."); } }
    else toast("Sem internet: salvo só neste aparelho.");
    cfg = aplicarConfig(novo, ctx); dPers.close(); pintarAtalhos(); pintarBlocos();
  }
}
