// Assistente de IA: pergunte em português sobre compras, gastos, vendas, estoque e prejuízos.
import { db } from "../firebase.js";
import { traduzErro } from "../auth.js";
import { esc, toast, auditar, hojeISO } from "../util.js";
import { montarContexto, desdeData, EXEMPLOS } from "../core/assistente.js";
import { perguntarIA } from "../core/ia.js";
import { MSG_IA } from "../core/nota-ia.js";
import { collection, doc, getDocs, getDoc, setDoc, query, where } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const CACHE_MS = 10 * 60 * 1000;
const lista = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));

export async function render(el, { perfil }) {
  const admin = perfil.papel === "admin";
  let cfg = {}, cache = null, hist = [], ocupado = false;
  try { const c = await getDoc(doc(db, "config", "assistente")); cfg = c.exists() ? c.data() : {}; } catch (e) { /* segue */ }
  if (!admin && cfg.gerente !== true) { el.innerHTML = '<div class="card">O assistente ainda não foi liberado para o seu perfil. Fale com um sócio.</div>'; return () => {}; }

  el.innerHTML = `<div id="raiz" style="max-width:48rem">
    <div class="card mb-4"><p class="text-ink/70">Pergunte em português, como numa conversa. O assistente consulta os dados do sistema ${admin ? "(compras, financeiro, caixa, contas, estoque e prejuízos)" : "(estoque e prejuízos, sem valores em dinheiro)"} dos últimos 18 meses.</p>
      <div class="flex flex-wrap gap-2 mt-3" id="ex">${(admin ? EXEMPLOS : [EXEMPLOS[2]]).map((x) => `<button class="btn-alt" data-ex="${esc(x)}">${esc(x)}</button>`).join("")}</div></div>
    <div id="chat" class="space-y-3 mb-4"></div>
    <form id="fq" class="card flex flex-wrap gap-3 items-end no-print"><label class="flex-1" style="min-width:12rem">Sua pergunta<input name="q" class="input" maxlength="500" autocomplete="off" placeholder="Ex.: quanto paguei de energia esse mês?" style="margin:0"></label>
      <button class="btn">Perguntar</button></form>
    <div class="flex flex-wrap gap-3 mt-4 items-center no-print"><button class="btn-alt" data-act="atualizar">Atualizar dados</button><span class="text-xs text-ink/70" id="quando"></span></div>
    ${admin ? `<div class="card mt-5"><h3 class="h2">Liberar para gerentes</h3><p class="text-sm text-ink/70">Quando liberado, o gerente usa o assistente só com dados de estoque e prejuízos, <b>sem valores em dinheiro</b>.</p>
      <button class="btn-alt mt-3" data-act="lib">${cfg.gerente === true ? "Bloquear para gerentes" : "Liberar para gerentes"}</button></div>` : ""}
    <p class="text-xs text-ink/70 mt-4">A IA pode errar. Confira valores importantes nas telas do sistema. As perguntas e os dados consultados são enviados ao Google (Gemini) para gerar a resposta. A conversa não fica salva.</p>
  </div>`;
  const raiz = el.querySelector("#raiz"), chat = raiz.querySelector("#chat"), fq = raiz.querySelector("#fq");
  const bolha = (cls, html) => { const d = document.createElement("div"); d.className = `card ${cls}`; d.innerHTML = html; chat.appendChild(d); d.scrollIntoView({ block: "nearest" }); return d; };
  const texto = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");

  async function carregar(forcar) {
    if (!forcar && cache && Date.now() - cache.em < CACHE_MS) return cache;
    const hoje = hojeISO(), desde = desdeData(hoje), dados = {};
    const g = async (nome, ...f) => lista(await getDocs(query(collection(db, nome), ...f)));
    [dados.insumos, dados.lotes, dados.prejuizos] = await Promise.all([g("insumos"), g("lotes", where("qtdAtual", ">", 0)), g("prejuizos", where("data", ">=", desde))]);
    if (admin) {
      [dados.compras, dados.lancamentos, dados.fechamentos, dados.contas, dados.custos] = await Promise.all([
        g("compras", where("data", ">=", desde)), g("lancamentos", where("data", ">=", desde)), g("fechamentos", where("data", ">=", desde)), g("contas", where("vencimento", ">=", desde)), g("insumos_custos")]);
    }
    const c = montarContexto(dados, { hoje, completo: admin });
    cache = { ...c, em: Date.now() };
    raiz.querySelector("#quando").textContent = `Dados atualizados às ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Fortaleza" })}${c.cortou ? " (período mais antigo foi reduzido por excesso de dados)" : ""}`;
    return cache;
  }

  async function perguntar(q) {
    q = q.trim(); if (!q || ocupado) return;
    ocupado = true; fq.querySelector(".btn").disabled = true;
    bolha("", `<b>Você:</b> ${esc(q)}`);
    const esp = bolha("", '<span class="text-ink/70">Consultando os dados e pensando...</span>');
    try {
      const ctx = await carregar(false), r = await perguntarIA(q, ctx.texto, hist);
      esp.innerHTML = `<b>Assistente:</b><div class="mt-1">${texto(r)}</div>`;
      hist.push({ p: q, r }); hist = hist.slice(-3);
      auditar(perfil, "assistente_pergunta", q.slice(0, 100)).catch(() => {});
    } catch (e) { esp.remove(); console.error(e); toast(MSG_IA[e.message] || traduzErro(e)); }
    finally { ocupado = false; fq.querySelector(".btn").disabled = false; }
  }

  raiz.addEventListener("submit", (e) => { e.preventDefault(); const v = fq.elements.q.value; fq.reset(); perguntar(v); });
  raiz.addEventListener("click", async (e) => {
    const x = e.target.closest("[data-ex]"); if (x) return perguntar(x.dataset.ex);
    const b = e.target.closest("[data-act]"); if (!b) return;
    b.disabled = true;
    try {
      if (b.dataset.act === "atualizar") { await carregar(true); toast("Dados atualizados."); }
      else if (b.dataset.act === "lib") { const novo = cfg.gerente !== true; await setDoc(doc(db, "config", "assistente"), { gerente: novo }, { merge: true }); cfg.gerente = novo; b.textContent = novo ? "Bloquear para gerentes" : "Liberar para gerentes"; await auditar(perfil, "assistente_gerente", novo ? "liberado" : "bloqueado"); toast(novo ? "Liberado para gerentes (sem valores)." : "Bloqueado para gerentes."); }
    } catch (err) { console.error(err); toast(traduzErro(err)); } finally { b.disabled = false; }
  });
  return () => {};
}
