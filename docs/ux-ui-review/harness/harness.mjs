// Servidor local + navegador com Firebase/Tailwind/fontes simulados (só para testes visuais).
import { chromium } from "/opt/npm-tools/node_modules/playwright/index.mjs";
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const HERE = path.dirname(new URL(import.meta.url).pathname);
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json" };
export const VPS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };
export const vpDe = (n) => VPS[n] || (/^w(\d+)$/.test(n) ? { width: +n.slice(1), height: +n.slice(1) < 768 ? 800 : 768 } : null);
export async function iniciar(root, uid = "u_davi") {
  const TW = fs.readFileSync("/tmp/tw.css", "utf8");
  const srv = http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split("?")[0]); const base = u.startsWith("/__h/") ? HERE : root; if (u.startsWith("/__h/")) u = u.slice(4);
    const f = path.join(base, u === "/" ? "index.html" : u);
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" }); r.end(b); } });
  }).listen(0);
  const O = `http://localhost:${srv.address().port}`;
  const browser = await chromium.launch();
  async function contexto(vp, logado = true) {
    const v = vpDe(vp), mov = v.width < 768;
    const ctx = await browser.newContext({ viewport: v, deviceScaleFactor: 1, isMobile: mov, hasTouch: mov, locale: "pt-BR", timezoneId: "America/Fortaleza" });
    await ctx.route("**/*", async (route) => {
      const u = route.request().url();
      if (u.startsWith(O)) return route.continue();
      if (u.includes("cdn.tailwindcss.com")) return route.fulfill({ contentType: "text/javascript", body: `window.tailwind={};var s=document.createElement('style');s.textContent=${JSON.stringify(TW)};document.head.appendChild(s);` });
      if (u.includes("fonts.googleapis.com")) return route.fulfill({ contentType: "text/css", body: "" });
      if (u.includes("gstatic.com/firebasejs")) return route.fulfill({ contentType: "text/javascript", body: `export * from "${O}/__h/mock-firebase.mjs";` });
      return route.abort();
    });
    await ctx.addInitScript((id) => { globalThis.__MOCK_UID = id; }, logado ? uid : "");
    const page = await ctx.newPage();
    const erros = []; page.on("pageerror", (e) => erros.push("pageerror: " + e.message)); page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|net::ERR/.test(m.text())) erros.push("console: " + m.text().slice(0, 160)); });
    return { ctx, page, erros };
  }
  return { O, contexto, fechar: async () => { await browser.close(); srv.close(); } };
}
