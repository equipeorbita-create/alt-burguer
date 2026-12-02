// Modo sem internet (Fase 13A): aviso na tela e bloqueio de ações que gravam. Só leitura do que já foi aberto.
import { toast } from "../util.js";

// Botões "data-act" que só LEEM (podem funcionar offline). Todo o resto é bloqueado sem internet.
const SO_LEITURA = new Set(["imprimir", "imprimir1", "etq", "etqs", "csv", "csvmodelo", "ver", "verFatura", "precos", "lotes", "det", "limpar", "cozinha", "metas"]);
const MSG = "Sem internet: neste momento o sistema só permite consultar. Volte quando a conexão voltar para salvar.";

export function registrarOffline() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Sem modo offline:", e));
}

export function iniciarOffline() {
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
    if (!b || (b.dataset.act && SO_LEITURA.has(b.dataset.act))) return;
    e.preventDefault(); e.stopImmediatePropagation(); toast(MSG);
  }, true);
  document.addEventListener("submit", (e) => {
    if (navigator.onLine || e.target.dataset.leitura === "1") return;
    e.preventDefault(); e.stopImmediatePropagation(); toast(MSG);
  }, true);
}
