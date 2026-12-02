import { observarSessao, sair } from "./auth.js";
import { esc, PAPEIS } from "./util.js";
import { db } from "./firebase.js";
import { iniciarOffline, registrarOffline } from "./core/offline.js";
import { icone } from "./core/icones.js";
import { ATALHOS } from "./core/inicio-config.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const MODULOS = {
  inicio:       { nome: "Início",       grupo: "", desc: "", icone: "inicio",       papeis: ["admin", "gerente", "funcionario"], carregar: () => import("./modules/inicio.js") },
  rotinas:      { nome: "Rotinas",      grupo: "op", desc: "Checklists do dia e registro de prejuízos.", icone: "rotinas",      papeis: ["admin", "gerente", "funcionario"], carregar: () => import("./modules/rotinas.js") },
  portal:       { nome: "Portal",       grupo: "op", desc: "Avisos, manual, seu ponto e seu histórico.", icone: "portal",       papeis: ["admin", "gerente", "funcionario"], carregar: () => import("./modules/portal.js") },
  tarefas:      { nome: "Tarefas",      grupo: "op", desc: "Quadro de tarefas e implantação.", icone: "tarefas",      papeis: ["admin", "gerente", "funcionario"], carregar: () => import("./modules/tarefas.js") },
  estoque:      { nome: "Estoque",      grupo: "op", desc: "Insumos, compras, baixas, lotes e validades.", icone: "estoque",      papeis: ["admin", "gerente", "funcionario"], carregar: () => import("./modules/estoque.js") },
  cardapio:     { nome: "Cardápio",     grupo: "op", desc: "Fichas técnicas, custos e modo cozinha.", icone: "cardapio",     papeis: ["admin", "gerente", "funcionario"], carregar: () => import("./modules/cardapio.js") },
  equipe:       { nome: "Equipe",       grupo: "op", desc: "Ponto, escala e frequência da equipe.", icone: "equipe",       papeis: ["admin", "gerente"],               carregar: () => import("./modules/equipe.js") },
  caixa:        { nome: "Caixa",        grupo: "op", desc: "Fechamento diário do caixa.", icone: "caixa",        papeis: ["admin", "gerente"],               carregar: () => import("./modules/caixa.js") },
  contas:       { nome: "Contas",       grupo: "gestao", desc: "Contas a pagar, cartão e gastos por pagamento.", icone: "contas",       papeis: ["admin"],                          carregar: () => import("./modules/contas.js") },
  financeiro:   { nome: "Financeiro",   grupo: "gestao", desc: "Lançamentos e resumo financeiro.", icone: "financeiro",   papeis: ["admin"],                          carregar: () => import("./modules/financeiro.js") },
  societario:   { nome: "Societário",   grupo: "gestao", desc: "Dinheiro dos sócios e empréstimos.", icone: "societario",   papeis: ["admin"],                          carregar: () => import("./modules/societario.js") },
  fornecedores: { nome: "Fornecedores", grupo: "gestao", desc: "Fornecedores e orçamentos.", icone: "fornecedores", papeis: ["admin"],                          carregar: () => import("./modules/fornecedores.js") },
  patrimonio:   { nome: "Patrimônio",   grupo: "gestao", desc: "Equipamentos e bens do negócio.", icone: "patrimonio",   papeis: ["admin"],                          carregar: () => import("./modules/patrimonio.js") },
  relatorios:   { nome: "Relatórios",   grupo: "gestao", desc: "Financeiro, cardápio, estoque e equipe em números.", icone: "relatorios",   papeis: ["admin"],                          carregar: () => import("./modules/relatorios.js") },
  assistente:   { nome: "Assistente IA", grupo: "sistema", desc: "Pergunte sobre compras, gastos e vendas.", icone: "assistente",  papeis: ["admin", "gerente"],               carregar: () => import("./modules/assistente.js") },
  backup:       { nome: "Backup",       grupo: "sistema", desc: "Cópia de segurança dos dados.", icone: "backup",       papeis: ["admin"],                          carregar: () => import("./modules/backup.js") },
  usuarios:     { nome: "Usuários",     grupo: "sistema", desc: "Acessos e perfis da equipe.", icone: "usuarios",     papeis: ["admin"],                          carregar: () => import("./modules/usuarios.js") }
};

// Barra inferior do celular: os atalhos mais usados de cada perfil (o resto fica em "Mais")
const DESTAQUE = {
  admin: ["inicio", "caixa", "estoque", "cardapio", "financeiro"],
  gerente: ["inicio", "caixa", "rotinas", "estoque", "cardapio"],
  funcionario: ["inicio", "rotinas", "portal", "estoque", "cardapio"]
};
const GRUPOS = [["", ""], ["op", "Operação"], ["gestao", "Gestão"], ["sistema", "Sistema"]];

const $ = (id) => document.getElementById(id);
const norm = (t) => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sem armazenamento */ } };
const ler = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
let perfil = null;
let lista = [];       // módulos que este perfil pode abrir
let iniciado = false;
let limpar = null;    // função de limpeza do módulo aberto (ex.: parar escuta em tempo real)
const larga = window.matchMedia("(min-width:768px)");

// ---------- menu: gaveta no celular, barra lateral (recolhível) no computador ----------
const menu = (aberto) => {
  const l = $("lateral");
  l.classList.toggle("aberta", aberto);
  $("scrim").classList.toggle("on", aberto);
  sincronizarMenu();
  if (aberto) l.querySelector("a.nav.on, a.nav")?.focus();
};
// no celular o menu fechado não pode receber foco do teclado
function sincronizarMenu() {
  const l = $("lateral");
  l.inert = !larga.matches && !l.classList.contains("aberta");
}
function recolher(forcar) {
  const c = forcar ?? !document.body.classList.contains("menu-c");
  document.body.classList.toggle("menu-c", c);
  const b = $("recolher");
  b.setAttribute("aria-expanded", String(!c));
  b.setAttribute("aria-label", c ? "Expandir menu" : "Recolher menu");
  guardar("alt_menu", c ? "c" : "e");
}

observarSessao(async (p) => {
  if (!p) return location.replace("index.html");
  if (p.papel === "quiosque") return location.replace("ponto.html");   // a conta do tablet só abre a tela de ponto
  perfil = p;
  let iaGerente = false;   // o gerente só vê o Assistente se os sócios liberaram
  if (p.papel === "gerente") { try { const c = await getDoc(doc(db, "config", "assistente")); iaGerente = c.exists() && c.data().gerente === true; } catch (e) { /* sem acesso */ } }
  lista = Object.entries(MODULOS).filter(([k, m]) => m.papeis.includes(p.papel) && (k !== "assistente" || p.papel === "admin" || iaGerente));

  const ini = (p.nome || "?").trim().charAt(0).toUpperCase();
  $("quem").innerHTML = `<div class="av" aria-hidden="true">${esc(ini)}</div><div class="tx"><b>${esc(p.nome)}</b><span>${esc(PAPEIS[p.papel] || p.papel)}</span></div>`;
  $("inicial").textContent = ini;
  const link = ([k, m]) => `<a class="nav" data-k="${k}" href="#/${k}" title="${m.nome}">${icone(m.icone)}<span>${m.nome}</span></a>`;
  $("menu").innerHTML = GRUPOS.map(([g, t]) => {
    const itens = lista.filter(([, m]) => m.grupo === g);
    return itens.length ? `<div class="grp">${t ? `<div class="grp-t">${t}</div>` : ""}${itens.map(link).join("")}</div>` : "";
  }).join("");

  // Celular: barra inferior com os módulos mais usados + "Mais" (abre o menu completo)
  const fixos = lista.length <= 5 ? lista : (DESTAQUE[p.papel] || []).map((k) => lista.find(([x]) => x === k)).filter(Boolean);
  $("bottom").innerHTML = fixos.map(([k, m]) =>
    `<a data-k="${k}" href="#/${k}">${icone(m.icone)}<span>${m.nome}</span></a>`).join("") +
    (lista.length > fixos.length ? `<button type="button" id="mais">${icone("mais")}<span>Mais</span></button>` : "");

  if (!iniciado) {
    iniciado = true;
    $("recolher").innerHTML = icone("recolher", 20);
    $("fechar").innerHTML = icone("fechar", 20);
    $("sair").innerHTML = icone("sair", 20);
    $("buscar").innerHTML = `${icone("buscar", 20)}<span class="txt">Buscar páginas e ações</span><kbd>Ctrl K</kbd>`;
    const pref = ler("alt_menu");
    recolher(pref ? pref === "c" : window.innerWidth < 1100);
    sincronizarMenu();
    larga.addEventListener("change", () => { menu(false); sincronizarMenu(); });
    window.addEventListener("hashchange", () => rotear(true));
    $("sair").addEventListener("click", async () => { await sair(); location.replace("index.html"); });
    $("abrir").addEventListener("click", () => menu(true));
    $("fechar").addEventListener("click", () => menu(false));
    $("recolher").addEventListener("click", () => recolher());
    $("scrim").addEventListener("click", () => menu(false));
    $("bottom").addEventListener("click", (e) => { if (e.target.closest("#mais")) menu(true); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && $("lateral").classList.contains("aberta")) { menu(false); $("abrir").focus(); }
      const emCampo = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "");
      if ((e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !emCampo && !document.querySelector("dialog[open]"))) { e.preventDefault(); abrirBusca(); }
    });
    iniciarBusca();
    observarTabelas();
    iniciarOffline(p); registrarOffline();
  }
  rotear(false);
});

async function rotear(navegou = true) {
  if (limpar) { limpar(); limpar = null; }
  const chave = location.hash.replace("#/", "") || "inicio";
  const m = MODULOS[chave];
  const main = $("conteudo");
  menu(false);
  window.scrollTo(0, 0);
  if (!m || !m.papeis.includes(perfil.papel)) {
    cabecalho("Sem acesso", "", "");
    main.innerHTML = `<div class="vazio">Você não tem acesso a esta página.</div>`;
    return;
  }
  document.querySelectorAll("#menu a, #bottom a").forEach((a) => {
    const on = a.dataset.k === chave;
    a.classList.toggle("on", on);
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  cabecalho(m.nome, m.desc, m.grupo);
  main.innerHTML = esqueleto();
  main.setAttribute("aria-busy", "true");
  if (navegou) $("titulo").focus({ preventScroll: true });   // leitor de tela anuncia a nova página
  try {
    const mod = await m.carregar();
    main.innerHTML = "";
    const r = await mod.render(main, { perfil });
    limpar = typeof r === "function" ? r : null;
  } catch (e) {
    console.error(e);
    main.innerHTML = `<div class="vazio">Não foi possível carregar esta página. Verifique a internet e tente de novo.</div>`;
  } finally { main.removeAttribute("aria-busy"); }
}

function cabecalho(nome, desc, grupo) {
  $("titulo").textContent = nome;
  $("sub").textContent = desc || "";
  $("tbTitulo").textContent = nome;
  document.title = `${nome} · ALT BURGUER`;
  const g = (GRUPOS.find(([k]) => k === grupo) || [])[1];
  $("crumb").innerHTML = `ALT BURGUER<i>/</i>${g ? `${g}<i>/</i>` : ""}<b aria-current="page">${esc(nome)}</b>`;
}

// carregando: blocos cinza em vez de só um texto
const esqueleto = () => `<div class="skel" style="height:44px;width:min(100%,22rem);margin-bottom:16px"></div>
  <div class="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" style="margin-bottom:16px">${'<div class="skel" style="height:96px"></div>'.repeat(4)}</div>
  <div class="skel" style="height:220px"></div><span class="sr" role="status">Carregando…</span>`;

// ---------- busca de páginas e ações (Ctrl+K ou /) ----------
let itensBusca = [], sel = 0;
function montarItensBusca() {
  const rotasOk = new Set(lista.map(([k]) => k));
  const paginas = lista.map(([k, m]) => ({ t: m.nome, rota: k, ic: m.icone, tipo: "Página" }));
  const acoes = Object.values(ATALHOS)
    .filter((a) => a.aba && !a.so && a.papeis.includes(perfil.papel) && rotasOk.has(a.rota))
    .map((a) => ({ t: a.nome, rota: a.rota, aba: a.aba, ic: MODULOS[a.rota].icone, tipo: "Ação" }));
  itensBusca = [...paginas, ...acoes];
}
function pintarBusca() {
  const q = norm($("bsq").value).split(/\s+/).filter(Boolean);
  const vis = itensBusca.filter((i) => q.every((p) => norm(i.t).includes(p)));
  sel = Math.min(sel, Math.max(vis.length - 1, 0));
  $("bsl").innerHTML = vis.length
    ? vis.map((i, n) => `<li role="option" id="bs${n}" aria-selected="${n === sel}" data-n="${itensBusca.indexOf(i)}">${icone(i.ic, 20)}<span>${esc(i.t)}</span><small>${i.tipo}</small></li>`).join("")
    : `<li class="bs-vazio" style="cursor:default">Nada encontrado para "${esc($("bsq").value)}".</li>`;
  $("bsq").setAttribute("aria-activedescendant", vis.length ? "bs" + sel : "");
  $("bsl").querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  return vis;
}
function irPara(i) {
  $("busca").close();
  if (i.aba) { try { sessionStorage.setItem("alt_aba", `${i.rota}:${i.aba}`); } catch (e) { /* sem storage */ } }
  if (location.hash === `#/${i.rota}`) rotear(true); else location.hash = `#/${i.rota}`;
}
function abrirBusca() {
  if (!perfil) return;
  menu(false);
  montarItensBusca(); sel = 0;
  $("bsq").value = "";
  pintarBusca();
  $("busca").showModal();
  $("bsq").focus();
}
function iniciarBusca() {
  $("buscar").addEventListener("click", abrirBusca);
  $("bsq").addEventListener("input", () => { sel = 0; pintarBusca(); });
  $("bsq").addEventListener("keydown", (e) => {
    const vis = [...$("bsl").querySelectorAll("[data-n]")];
    if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(sel + 1, vis.length - 1); pintarBusca(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(sel - 1, 0); pintarBusca(); }
    else if (e.key === "Enter" && vis[sel]) { e.preventDefault(); irPara(itensBusca[+vis[sel].dataset.n]); }
  });
  $("bsl").addEventListener("click", (e) => { const li = e.target.closest("[data-n]"); if (li) irPara(itensBusca[+li.dataset.n]); });
  $("busca").addEventListener("click", (e) => { if (e.target === $("busca")) $("busca").close(); });   // clicar fora fecha
}

// No celular, tabelas viram cartões. Aqui cada célula recebe o nome da sua coluna
// (feito automaticamente, para todas as telas, inclusive as das próximas fases).
function rotularTabelas() {
  document.querySelectorAll("#conteudo table:not([data-resp])").forEach((t) => {
    t.dataset.resp = "1";
    const linhas = [...t.querySelectorAll("tr")];
    const cab = linhas.find((tr) => tr.children.length && [...tr.children].every((c) => c.tagName === "TH"));
    if (!cab) { if (!t.querySelector("th")) t.classList.add("stack"); return; }
    const nomes = [...cab.children].map((th) => th.textContent.trim());
    cab.classList.add("cab");
    t.classList.add("resp");
    linhas.forEach((tr) => {
      if (tr === cab) return;
      let i = 0;
      [...tr.children].forEach((td) => {
        td.dataset.label = td.colSpan > 1 ? "" : (nomes[i] || "");
        i += td.colSpan || 1;
      });
    });
  });
}
// campos de busca e filtros sem rótulo visível ganham um nome para leitores de tela
function rotularCampos() {
  document.querySelectorAll("#conteudo :is(input,select,textarea):not([type=hidden]):not([type=checkbox]):not([type=radio]):not([aria-label]):not([aria-labelledby])").forEach((e) => {
    if (e.closest("label") || e.labels?.length) return;
    const t = (e.placeholder || e.options?.[0]?.textContent || e.name || "").trim();
    if (t) e.setAttribute("aria-label", t);
  });
}
// a aba escolhida sempre aparece inteira na faixa de abas (que rola de lado no celular)
let abaVista = "";
function mostrarAbaAtiva() {
  const barra = document.getElementById("abas"), on = barra?.querySelector(".on");
  if (!on) { abaVista = ""; return; }
  const chave = on.textContent;
  if (chave === abaVista) return;
  abaVista = chave;
  const reduz = window.matchMedia("(prefers-reduced-motion:reduce)").matches;
  barra.scrollTo({ left: on.offsetLeft - (barra.clientWidth - on.offsetWidth) / 2, behavior: reduz ? "auto" : "smooth" });
}
function observarTabelas() {
  let quadro = 0;
  new MutationObserver(() => {
    cancelAnimationFrame(quadro);
    quadro = requestAnimationFrame(() => { rotularTabelas(); rotularCampos(); mostrarAbaAtiva(); });
  }).observe($("conteudo"), { childList: true, subtree: true });
}
