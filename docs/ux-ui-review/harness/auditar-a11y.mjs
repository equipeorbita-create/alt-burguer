// Verificações automáticas de acessibilidade (contraste, nomes, áreas de toque, foco). Uso: node auditar-a11y.mjs <app> <saida.json>
import fs from "node:fs"; import { iniciar } from "./harness.mjs";
const [root, out] = process.argv.slice(2);
const MODS = ["inicio", "rotinas", "portal", "tarefas", "estoque", "cardapio", "equipe", "caixa", "contas", "financeiro", "societario", "fornecedores", "patrimonio", "relatorios", "assistente", "backup", "usuarios"];
const H = await iniciar(root), res = [];
function verificar() {
  const lum = (c) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const rgba = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p[3] ?? 1]; };
  const mix = (f, b) => [f[0] * f[3] + b[0] * (1 - f[3]), f[1] * f[3] + b[1] * (1 - f[3]), f[2] * f[3] + b[2] * (1 - f[3]), 1];
  const fundo = (e) => { const pilha = []; for (let x = e; x; x = x.parentElement) { const c = rgba(getComputedStyle(x).backgroundColor); if (c && c[3] > 0) { pilha.push(c); if (c[3] === 1) break; } } let b = [244, 241, 230, 1]; for (const c of pilha.reverse()) b = mix(c, b); return b; };
  const nome = (e) => e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + (e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
  const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && !e.closest("dialog:not([open])") && !e.closest("[inert]") ; };
  const r = { contraste: [], semNome: [], pequenos: [], semLabel: [] };
  const vistos = new Set();
  for (const e of document.querySelectorAll("body *")) {
    if (!vis(e)) continue;
    const temTexto = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
    if (temTexto) { const cs = getComputedStyle(e); const fg = rgba(cs.color); if (fg) { const bg = fundo(e); const f = mix(fg, bg); const a = lum(f) + .05, b = lum(bg) + .05; const ratio = Math.max(a, b) / Math.min(a, b); const px = parseFloat(cs.fontSize), grande = px >= 24 || (px >= 18.66 && +cs.fontWeight >= 700); if (ratio < (grande ? 3 : 4.5)) { const k = nome(e) + "|" + ratio.toFixed(2); if (!vistos.has(k)) { vistos.add(k); r.contraste.push({ el: nome(e), ratio: +ratio.toFixed(2), texto: e.textContent.trim().slice(0, 30) }); } } } }
    if (e.matches("button,a[href],[role=button]")) {
      const t = (e.textContent || "").trim() || e.getAttribute("aria-label") || e.getAttribute("title"); if (!t) r.semNome.push(nome(e));
      const b = e.getBoundingClientRect(); if ((b.width < 24 || b.height < 24) && !e.closest("table")) r.pequenos.push(nome(e) + " " + Math.round(b.width) + "x" + Math.round(b.height));
    }
    if (e.matches("input:not([type=hidden]):not([type=checkbox]):not([type=radio]),select,textarea")) { const tem = e.getAttribute("aria-label") || e.closest("label") || (e.id && document.querySelector(`label[for="${e.id}"]`)) || e.getAttribute("aria-labelledby"); if (!tem) r.semLabel.push(nome(e) + (e.placeholder ? ` [ph: ${e.placeholder.slice(0, 25)}]` : "")); }
  }
  r.h1 = document.querySelectorAll("h1").length; r.landmarks = ["header", "nav", "main", "aside"].map((t) => t + ":" + document.querySelectorAll(t).length).join(" ");
  return r;
}
for (const vp of ["desktop", "mobile"]) { const { ctx, page } = await H.contexto(vp);
  for (const m of MODS) { await page.goto(`${H.O}/app.html#/${m}`); await page.reload(); await page.waitForTimeout(800); res.push({ vp, m, ...(await page.evaluate(verificar)) }); }
  await ctx.close(); }
fs.writeFileSync(out, JSON.stringify(res, null, 1));
const agg = (k) => { const m = new Map(); res.forEach((r) => r[k].forEach((x) => { const key = typeof x === "string" ? x : x.el + " " + x.ratio; m.set(key, (m.get(key) || 0) + 1); })); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 14); };
for (const k of ["contraste", "semNome", "pequenos", "semLabel"]) console.log("==", k, res.reduce((a, r) => a + r[k].length, 0), JSON.stringify(agg(k)));
console.log("h1", [...new Set(res.map((r) => r.h1))], res[0].landmarks);
await H.fechar();
