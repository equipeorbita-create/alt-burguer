// Modo sem internet (Fase 13A): aviso na tela e bloqueio de ações que gravam. Só leitura do que já foi aberto.
import { toast, esc } from "../util.js";
import { filaDe, filaRetry, filaDescartar, sincronizar } from "./fila-dados.js";
import { TIPOS_FILA, resumo } from "./fila.js";

// Botões "data-act" que só LEEM (podem funcionar offline). Todo o resto é bloqueado sem internet.
const SO_LEITURA = new Set(["imprimir", "imprimir1", "etq", "etqs", "csv", "csvmodelo", "ver", "verFatura", "precos", "lotes", "det", "limpar", "cozinha", "metas"]);
// Fase 13B: estas ações GRAVAM, mas funcionam sem internet porque vão para a fila do aparelho (baixa de estoque, item de rotina, relato de prejuízo)
const COM_FILA = new Set(["baixar", "item", "novoPrej", "semPrej"]);
const MSG = "Sem internet: neste momento o sistema só permite consultar. Volte quando a conexão voltar para salvar.";

export function registrarOffline() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Sem modo offline:", e));
}

export function iniciarOffline(perfil) {
  const faixa = document.createElement("div");
  faixa.id = "faixaOffline"; faixa.setAttribute("role", "status");
  faixa.style.cssText = "position:fixed;left:0;right:0;top:0;z-index:60;background:#272928;color:#F4F1E6;text-align:center;padding:6px 12px;font-size:.85rem;font-weight:600;border-bottom:3px solid #EA681D;display:none";
  faixa.textContent = "Sem internet. Modo consulta: você vê o que já abriu antes, mas não consegue salvar.";
  document.body.appendChild(faixa);
  const atualiza = () => { faixa.style.display = navigator.onLine ? "none" : "block"; document.body.style.paddingTop = navigator.onLine ? "" : "34px"; };
  window.addEventListener("online", () => { atualiza(); toast("Conexão de volta."); });
  window.addEventListener("offline", atualiza);
  atualiza();
  // Barreira: sem internet, nada que grava passa (os dados ficariam presos e a hora do servidor seria errada)
  document.addEventListener("click", (e) => {
    if (navigator.onLine) return;
    const b = e.target.closest("[data-act],[data-foto]");
    if (!b || (b.dataset.act && (SO_LEITURA.has(b.dataset.act) || COM_FILA.has(b.dataset.act)))) return;
    e.preventDefault(); e.stopImmediatePropagation(); toast(MSG);
  }, true);
  document.addEventListener("submit", (e) => {
    if (navigator.onLine || e.target.dataset.leitura === "1" || e.target.id === "fP") return;
    e.preventDefault(); e.stopImmediatePropagation(); toast(MSG);
  }, true);

  // ---- Fase 13B: fila de envio ----
  const chip = document.createElement("button");
  chip.type = "button"; chip.style.cssText = "position:fixed;right:12px;bottom:84px;z-index:58;background:#EA681D;color:#fff;border-radius:999px;padding:10px 16px;font-weight:700;font-size:.9rem;box-shadow:0 4px 14px rgba(0,0,0,.3);display:none";
  document.body.appendChild(chip);
  const painel = document.createElement("div");
  painel.style.cssText = "position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.5);display:none;align-items:center;justify-content:center;padding:16px";
  document.body.appendChild(painel);
  const lista = () => filaDe(perfil.uid);
  function pintarChip() { const n = lista().length; chip.style.display = n ? "block" : "none"; chip.textContent = `${n} pendente${n > 1 ? "s" : ""} de envio`; if (painel.style.display === "flex") pintarPainel(); }
  function pintarPainel() {
    const l = lista();
    painel.innerHTML = `<div class="card" style="max-width:34rem;width:100%;max-height:85vh;overflow:auto"><h3 class="h2 mb-2">Pendentes de envio</h3>
      <p class="text-sm text-ink/70 mb-3">Feitos sem internet e guardados neste aparelho. Saem sozinhos quando a conexão volta.</p>
      ${l.length ? l.map((c) => `<div class="py-2 border-b border-ink/10"><div class="font-semibold">${esc(TIPOS_FILA[c.tipo] || c.tipo)}</div><div class="text-sm">${esc(resumo(c))}</div>
        ${c.status === "falhou" ? `<div class="text-sm mt-1" style="color:#8a1d10"><b>Falhou:</b> ${esc(c.erro)}</div><div class="flex gap-2 mt-2"><button class="btn-alt" data-fa="retry" data-id="${c.id}">Tentar de novo</button><button class="btn-alt" data-fa="del" data-id="${c.id}">Descartar</button></div>` : '<div class="text-xs text-ink/70">aguardando envio</div>'}</div>`).join("") : "<p>Nada pendente.</p>"}
      <div class="flex gap-3 justify-end mt-4"><button class="btn-alt" data-fa="fechar">Fechar</button><button class="btn" data-fa="enviar">Enviar agora</button></div></div>`;
  }
  async function enviar(avisar) {
    if (!navigator.onLine) return avisar && toast("Ainda sem internet.");
    try {
      const r = await sincronizar(perfil);
      if (r && (r.enviados || r.falhas)) toast(`${r.enviados ? r.enviados + " item(ns) enviado(s). " : ""}${r.falhas ? r.falhas + " com problema: veja em Pendentes." : ""}`);
    } catch (e) { console.error(e); if (avisar) toast("Não foi possível enviar agora. Tentaremos de novo."); }
    pintarChip();
  }
  chip.addEventListener("click", () => { pintarPainel(); painel.style.display = "flex"; });
  painel.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fa]");
    if (!b) { if (e.target === painel) painel.style.display = "none"; return; }
    if (b.dataset.fa === "fechar") painel.style.display = "none";
    else if (b.dataset.fa === "enviar") enviar(true);
    else if (b.dataset.fa === "retry") { filaRetry(b.dataset.id); enviar(true); }
    else if (b.dataset.fa === "del" && confirm("Descartar este item? Ele não será enviado.")) filaDescartar(b.dataset.id);
  });
  window.addEventListener("alt-fila", pintarChip);
  window.addEventListener("online", () => setTimeout(() => enviar(false), 1500));
  setInterval(() => { if (navigator.onLine && lista().some((c) => c.status === "pendente")) enviar(false); }, 60000);
  pintarChip(); setTimeout(() => enviar(false), 3000);
}
