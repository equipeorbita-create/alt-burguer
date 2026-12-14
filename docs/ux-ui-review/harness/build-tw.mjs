// Gera o CSS do Tailwind localmente (só para os prints; o app publicado usa o CDN).
import { compile } from "/opt/npm-tools/node_modules/tailwindcss/dist/lib.mjs";
import fs from "node:fs"; import path from "node:path";
const root = process.argv[2], out = process.argv[3];
const base = "/opt/npm-tools/node_modules/tailwindcss/";
const css = `@import "tailwindcss"; @theme { --color-ink:#272928; --color-paper:#F4F1E6; --color-brand:#EA681D; --color-brand-dark:#B8470B; }`;
const c = await compile(css, { base, loadStylesheet: async (id, b) => { const p = id === "tailwindcss" ? base + "index.css" : path.resolve(b, id); return { path: p, base: path.dirname(p), content: fs.readFileSync(p, "utf8") }; } });
const toks = new Set();
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => { const p = path.join(d, e.name); if (e.isDirectory()) { if (!/docs|node_modules/.test(e.name)) walk(p); } else if (/\.(js|html)$/.test(e.name)) (fs.readFileSync(p, "utf8").match(/[A-Za-z0-9_:\/\[\]\.\-%#]+/g) || []).forEach((t) => toks.add(t)); });
walk(root);
// O Tailwind v4 usa camadas (@layer); o CDN v3 do app publicado não. Tiramos as camadas para os prints ficarem fiéis ao app real.
function semCamadas(css) {
  let o = "", i = 0;
  while (i < css.length) {
    const m = /@layer\s+[\w-,\s]+(\{|;)/y; m.lastIndex = i;
    const r = m.exec(css);
    if (r) { if (r[1] === ";") { i = m.lastIndex; continue; } let d = 1, j = m.lastIndex; while (d && j < css.length) { if (css[j] === "{") d++; else if (css[j] === "}") d--; j++; } o += semCamadas(css.slice(m.lastIndex, j - 1)); i = j; }
    else { o += css[i++]; }
  }
  return o;
}
fs.writeFileSync(out, semCamadas(c.build([...toks])));
console.log("css", fs.statSync(out).size);
