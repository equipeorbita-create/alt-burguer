// ALT BURGUER · Service worker (Fase 13A): deixa o sistema abrir e ler sem internet.
// Arquivos do próprio site: tenta a internet primeiro (sempre a versão nova) e usa a cópia guardada se estiver sem sinal.
// Bibliotecas de fora (Tailwind, fontes, Firebase): usa a cópia guardada primeiro.
// Dados (Firestore, login, Drive) NÃO passam por aqui. Mudou os arquivos do sistema? Troque o número em VERSAO.
const VERSAO = "alt-17-1";
const ARQUIVOS = ["index.html", "app.html", "ponto.html", "css/app.css", "assets/favicon.svg", "js/app.js", "js/auth.js", "js/drive-config.js", "js/firebase-config.js", "js/firebase.js", "js/quiosque.js", "js/util.js", "js/core/assistente.js", "js/core/caixa-dados.js", "js/core/caixa.js", "js/core/compras-sugeridas.js", "js/core/custos.js", "js/core/equipe.js", "js/core/escala.js", "js/core/estoque-calc.js", "js/core/estoque.js", "js/core/etiquetas.js", "js/core/facial.js", "js/core/fila-dados.js", "js/core/fila.js", "js/core/financas.js", "js/core/foto.js", "js/core/gtin.js", "js/core/ia.js", "js/core/importar.js", "js/core/inicio-config.js", "js/core/nfe.js", "js/core/nota-ia.js", "js/core/offline.js", "js/core/ponto-edicao.js", "js/core/ponto.js", "js/core/producao.js", "js/core/resumo-dia.js", "js/core/rotinas.js", "js/core/scanner.js", "js/core/scripts.js", "js/modules/assistente.js", "js/modules/backup.js", "js/modules/caixa.js", "js/modules/cardapio.js", "js/modules/contas.js", "js/modules/equipe.js", "js/modules/estoque.js", "js/modules/financeiro.js", "js/modules/fornecedores.js", "js/modules/inicio.js", "js/modules/patrimonio.js", "js/modules/portal.js", "js/modules/relatorios.js", "js/modules/rotinas.js", "js/modules/societario.js", "js/modules/tarefas.js", "js/modules/usuarios.js", "js/core/icones.js"];
const EXTERNOS = ["https://cdn.tailwindcss.com", "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js", "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js", "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js",
  "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js", "https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js"];
const HOSTS_CACHE_PRIMEIRO = ["cdn.tailwindcss.com", "fonts.googleapis.com", "fonts.gstatic.com", "cdn.jsdelivr.net"];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSAO);
    await Promise.all([...ARQUIVOS, ...EXTERNOS].map((u) => c.add(new Request(u, { cache: "reload" })).catch(() => {})));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== VERSAO && k.startsWith("alt-")) await caches.delete(k); await self.clients.claim(); })());
});

const comTempo = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("tempo")), ms))]);

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    e.respondWith((async () => {
      const c = await caches.open(VERSAO);
      try {
        const r = await comTempo(fetch(req), 5000);
        if (r && r.ok) c.put(req, r.clone()).catch(() => {});
        return r;
      } catch (err) {
        const guardado = await c.match(req, { ignoreSearch: true });
        if (guardado) return guardado;
        if (req.mode === "navigate") { const h = await c.match("index.html"); if (h) return h; }
        throw err;
      }
    })());
  } else if (HOSTS_CACHE_PRIMEIRO.includes(url.hostname) || (url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/"))) {
    e.respondWith((async () => {
      const c = await caches.open(VERSAO), g = await c.match(req);
      if (g) return g;
      const r = await fetch(req);
      if (r && (r.ok || r.type === "opaque")) c.put(req, r.clone()).catch(() => {});
      return r;
    })());
  }
});
