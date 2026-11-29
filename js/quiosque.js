// Tablet de ponto na entrada. A pessoa escolhe o nome e digita a senha; o servidor do Firebase confere a senha
// (o tablet entra, só por um instante, com a conta da própria pessoa) e o registro sai com a hora do servidor.
import { observarSessao, sair, traduzErro } from "./auth.js";
import { db, firebaseConfig } from "./firebase.js";
import { esc } from "./util.js";
import { TIPOS_PONTO, proximosTipos, horaFortaleza, diaFortaleza } from "./core/ponto.js";
import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, query, where, orderBy, limit, getDocs, getDoc, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $ = (id) => document.getElementById(id);
const dlg = $("dlg"), tela = $("tela");
const erros = new Map();            // uid -> { n, ate }   (bloqueio local depois de 5 senhas erradas)
let equipe = [], tabletUid = "", volta = null, sessao = null;

setInterval(() => { $("relogio").textContent = horaFortaleza(Date.now()); $("data").textContent = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Fortaleza" }); }, 1000);
$("sairTablet").addEventListener("click", async () => { if (confirm("Sair deste tablet? Será preciso entrar de novo com a conta do tablet.")) { await sair(); location.replace("index.html"); } });
try { navigator.wakeLock?.request("screen"); } catch (e) { /* sem suporte: segue normal */ }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { try { navigator.wakeLock?.request("screen"); } catch (e) { /* nada */ } } });

observarSessao(async (p) => {
  if (!p) return location.replace("index.html");
  if (!["quiosque", "admin"].includes(p.papel)) { tela.innerHTML = '<p class="text-xl">Esta página é só para o tablet de ponto da entrada.</p>'; return; }
  tabletUid = p.uid;
  try {
    const s = await getDocs(query(collection(db, "usuarios"), where("papel", "in", ["funcionario", "gerente"])));
    equipe = s.docs.map((d) => ({ uid: d.id, ...d.data() })).filter((u) => u.ativo).sort((a, b) => a.nome.localeCompare(b.nome));
  } catch (e) { console.error(e); tela.innerHTML = '<p class="text-xl">Não foi possível carregar a equipe. Verifique a internet.</p>'; return; }
  inicio();
});

function inicio() {
  clearTimeout(volta); fechaSessao(); dlg.close?.();
  tela.innerHTML = equipe.length ? `<h2 class="text-3xl mb-4" style="font-family:var(--display);letter-spacing:.04em">TOQUE NO SEU NOME PARA BATER O PONTO</h2>
    <div class="grid gap-4 grid-cols-2 md:grid-cols-3">${equipe.map((m) => `<button class="k-nome" data-uid="${m.uid}">${esc(m.nome)}</button>`).join("")}</div>`
    : '<p class="text-xl">Nenhum funcionário ativo cadastrado.</p>';
}
tela.addEventListener("click", (e) => { const b = e.target.closest("[data-uid]"); if (b) pedirSenha(equipe.find((m) => m.uid === b.dataset.uid)); });

function pedirSenha(m) {
  const er = erros.get(m.uid);
  if (er && er.ate > Date.now()) return aviso(`Muitas tentativas erradas. Aguarde ${Math.ceil((er.ate - Date.now()) / 1000)} segundos.`);
  dlg.innerHTML = `<form id="fs" class="space-y-4" style="min-width:min(90vw,26rem)"><h2 class="h2 text-center">${esc(m.nome)}</h2>
    <label style="color:#F4F1E6;text-align:center">Digite sua senha<input id="senha" type="password" autocomplete="off" class="input" autofocus></label>
    <p id="msg" class="text-center font-semibold" style="color:#ffb067;min-height:1.5rem"></p>
    <div class="flex gap-3"><button type="button" id="cancela" class="k-acao sec" style="min-height:64px;font-size:1.2rem;flex:1">Voltar</button><button class="k-acao" style="min-height:64px;font-size:1.2rem;flex:1">Entrar</button></div></form>`;
  dlg.showModal();
  $("cancela").onclick = () => { dlg.close(); inicio(); };
  $("fs").onsubmit = async (ev) => {
    ev.preventDefault();
    const btn = ev.target.querySelector(".k-acao:not(.sec)"); btn.disabled = true; $("msg").textContent = "Conferindo…";
    try { await entrar(m, $("senha").value); }
    catch (err) {
      const e2 = erros.get(m.uid) || { n: 0, ate: 0 }; e2.n++; if (e2.n >= 5) { e2.ate = Date.now() + 60000; e2.n = 0; } erros.set(m.uid, e2);
      $("msg").textContent = traduzErro(err); btn.disabled = false; $("senha").value = ""; $("senha").focus();
    }
  };
}

function fechaSessao() { if (!sessao) return; const s = sessao; sessao = null; signOut(s.auth).catch(() => {}).finally(() => deleteApp(s.app).catch(() => {})); }

async function entrar(m, senha) {
  const app = initializeApp(firebaseConfig, "k" + Date.now()), auth = getAuth(app);
  try {
    const cred = await signInWithEmailAndPassword(auth, m.email, senha);
    if (cred.user.uid !== m.uid) throw new Error("outro usuario");
  } catch (e) { deleteApp(app).catch(() => {}); throw e; }
  const f = getFirestore(app);
  sessao = { app, auth, f };
  const s = await getDocs(query(collection(f, "ponto", m.uid, "registros"), orderBy("em", "desc"), limit(10)));
  const regs = s.docs.map((d) => { const x = d.data(); return { tipo: x.tipo, ms: x.em.toMillis() }; });
  dlg.close();
  acoes(m, regs);
}

function acoes(m, regs) {
  const hoje = diaFortaleza(Date.now()), deHoje = regs.filter((r) => diaFortaleza(r.ms) === hoje).reverse(), prox = proximosTipos(regs[0] || null, Date.now());
  tela.innerHTML = `<h2 class="text-4xl mb-1" style="font-family:var(--display)">OLÁ, ${esc(m.nome.toUpperCase())}!</h2><p class="mb-5 text-lg" style="color:rgba(244,241,230,.75)">O que você vai registrar?</p>
    <div class="grid gap-4 max-w-xl mx-auto">${prox.map((t, i) => `<button class="k-acao ${i ? "sec" : ""}" data-tipo="${t}">${TIPOS_PONTO[t]}</button>`).join("")}</div>
    ${deHoje.length ? `<p class="mt-6 text-lg">Hoje: ${deHoje.map((r) => `${TIPOS_PONTO[r.tipo]} <b>${horaFortaleza(r.ms)}</b>`).join(" · ")}</p>` : ""}
    <button class="mt-6 underline" id="naoSou">Não sou eu / cancelar</button>`;
  $("naoSou").onclick = inicio;
  volta = setTimeout(inicio, 30000);   // se ninguém tocar, volta para a lista
  tela.querySelectorAll("[data-tipo]").forEach((b) => b.addEventListener("click", async () => {
    tela.querySelectorAll("button").forEach((x) => { x.disabled = true; }); clearTimeout(volta);
    try {
      const ref = await addDoc(collection(sessao.f, "ponto", m.uid, "registros"), { tipo: b.dataset.tipo, em: serverTimestamp(), origem: "quiosque", metodo: "senha", por: m.uid, porNome: m.nome, quiosque: tabletUid });
      const em = (await getDoc(ref)).data().em.toMillis();
      tela.innerHTML = `<div style="font-size:6rem">✔</div><h2 class="text-4xl" style="font-family:var(--display)">${TIPOS_PONTO[b.dataset.tipo].toUpperCase()} REGISTRADA</h2><p class="text-3xl mt-3">${horaFortaleza(em)}</p><p class="text-xl mt-2" style="color:rgba(244,241,230,.75)">${esc(m.nome)}, até a próxima!</p>`;
      fechaSessao(); volta = setTimeout(inicio, 6000);
    } catch (err) { console.error(err); aviso(traduzErro(err)); inicio(); }
  }));
}

function aviso(txt) { const t = $("toast"); t.textContent = txt; t.classList.remove("hidden"); setTimeout(() => t.classList.add("hidden"), 4500); }
