// Tablet de ponto na entrada: toque no nome -> reconhecimento facial na hora (sem senha) -> registrar, com foto de evidência.
// Quem ainda não tem rosto cadastrado, ou não é reconhecido, digita a senha (conferida pelo Firebase: o tablet entra por instantes
// com a conta da própria pessoa). O rosto é comparado no próprio tablet com o modelo "biometria/{uid}", que a conta do tablet pode ler.
import { observarSessao, sair, traduzErro } from "./auth.js";
import { db, firebaseConfig } from "./firebase.js";
import { esc } from "./util.js";
import { TIPOS_PONTO, proximosTipos, horaFortaleza, diaFortaleza } from "./core/ponto.js";
import { carregarScript } from "./core/scripts.js";
import { prepararFoto, enviarParaDrive, driveConfigurado } from "./core/foto.js";
import { distancia, mediaDescritores, consistente, arred4, validoModelo, LIMIAR } from "./core/facial.js";
import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, doc, query, where, orderBy, limit, getDocs, getDoc, setDoc, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const FACE_LIB = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/dist/face-api.js";
const FACE_MODELOS = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model/";
const VERSAO_TERMO = "v1";
const $ = (id) => document.getElementById(id), dlg = $("dlg"), tela = $("tela");
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const erros = new Map();
let equipe = [], tabletUid = "", volta = null, sessao = null, modelos = null;

setInterval(() => { $("relogio").textContent = horaFortaleza(Date.now()); $("data").textContent = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Fortaleza" }); }, 1000);
$("sairTablet").addEventListener("click", async () => { if (confirm("Sair deste tablet? Será preciso entrar de novo com a conta do tablet.")) { await sair(); location.replace("index.html"); } });
try { navigator.wakeLock?.request("screen"); } catch (e) { /* sem suporte */ }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { try { navigator.wakeLock?.request("screen"); } catch (e) { /* nada */ } } });

// ---------- reconhecimento facial (face-api, roda no próprio tablet) ----------
const carregarModelos = () => modelos || (modelos = (async () => {
  await carregarScript(FACE_LIB);
  const f = window.faceapi;
  await Promise.all([f.nets.tinyFaceDetector.loadFromUri(FACE_MODELOS), f.nets.faceLandmark68TinyNet.loadFromUri(FACE_MODELOS), f.nets.faceRecognitionNet.loadFromUri(FACE_MODELOS)]);
  return f;
})().catch((e) => { modelos = null; throw e; }));

async function abrirCamera(caixa) {
  const v = document.createElement("video");
  v.setAttribute("playsinline", ""); v.muted = true; v.autoplay = true;
  v.style.cssText = "width:100%;max-width:440px;border-radius:20px;transform:scaleX(-1);background:#000;margin:0 auto";
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
  v.srcObject = stream; caixa.appendChild(v); await v.play();
  return { v, parar: () => stream.getTracks().forEach((t) => t.stop()) };
}
const quadro = (v) => { const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext("2d").drawImage(v, 0, 0); return c; };
const blobDe = (c) => new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85));
async function lerRosto(f, v) {
  const r = await f.detectSingleFace(v, new f.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 })).withFaceLandmarks(true).withFaceDescriptor();
  return r ? { d: Array.from(r.descriptor), score: r.detection.score } : null;
}

// ---------- entrada ----------
observarSessao(async (p) => {
  if (!p) return location.replace("index.html");
  if (!["quiosque", "admin"].includes(p.papel)) { tela.innerHTML = '<p class="text-xl">Esta página é só para o tablet de ponto da entrada.</p>'; return; }
  tabletUid = p.uid;
  try {
    const s = await getDocs(query(collection(db, "usuarios"), where("papel", "in", ["funcionario", "gerente"])));
    equipe = s.docs.map((d) => ({ uid: d.id, ...d.data() })).filter((u) => u.ativo).sort((a, b) => a.nome.localeCompare(b.nome));
  } catch (e) { console.error(e); tela.innerHTML = '<p class="text-xl">Não foi possível carregar a equipe. Verifique a internet.</p>'; return; }
  inicio();
  carregarModelos().catch(() => {});   // já deixa o reconhecimento pronto
});

function inicio() {
  clearTimeout(volta); fechaSessao(); if (dlg.open) dlg.close();
  tela.innerHTML = equipe.length ? `<h2 class="text-3xl mb-4" style="font-family:var(--display);letter-spacing:.04em">TOQUE NO SEU NOME PARA BATER O PONTO</h2>
    <div class="grid gap-4 grid-cols-2 md:grid-cols-3">${equipe.map((m) => `<button class="k-nome" data-uid="${m.uid}">${esc(m.nome)}</button>`).join("")}</div>` : '<p class="text-xl">Nenhum funcionário ativo cadastrado.</p>';
}
tela.addEventListener("click", (e) => { const b = e.target.closest("[data-uid]"); if (b) aoEscolher(equipe.find((m) => m.uid === b.dataset.uid)).catch((err) => { console.error(err); aviso(traduzErro(err)); inicio(); }); });

// Já tem rosto cadastrado? Abre a câmera direto. Sem rosto cadastrado (ou se algo falhar), pede a senha.
async function aoEscolher(m) {
  let modelo = null;
  try { const s = await getDoc(doc(db, "biometria", m.uid)); if (s.exists() && validoModelo(s.data().descritor)) modelo = s.data().descritor; } catch (e) { console.warn("sem leitura do modelo; usando senha", e); }
  if (!modelo) return pedirSenha(m);
  const v = await passoVerificar(m, modelo);
  if (!v) return inicio();
  if (v.metodo === "senha") return pedirSenha(m, v);          // não reconheceu / sem câmera: segue com a senha (registro marcado)
  const rs = await getDocs(query(collection(db, "ponto", m.uid, "registros"), orderBy("em", "desc"), limit(10)));
  sessao = { f: db, app: null, auth: null };                   // grava com a conta do tablet (as regras exigem modelo de rosto cadastrado)
  acoes(m, rs.docs.map((d) => { const x = d.data(); return { tipo: x.tipo, ms: x.em.toMillis() }; }), v);
}

function pedirSenha(m, previo = null) {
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
    try { await entrar(m, $("senha").value, previo); }
    catch (err) {
      const e2 = erros.get(m.uid) || { n: 0, ate: 0 }; e2.n++; if (e2.n >= 5) { e2.ate = Date.now() + 60000; e2.n = 0; } erros.set(m.uid, e2);
      $("msg").textContent = traduzErro(err); btn.disabled = false; $("senha").value = ""; $("senha").focus();
    }
  };
}

function fechaSessao() { if (!sessao) return; const s = sessao; sessao = null; if (!s.app) return; signOut(s.auth).catch(() => {}).finally(() => deleteApp(s.app).catch(() => {})); }

async function entrar(m, senha, previo = null) {
  const app = initializeApp(firebaseConfig, "k" + Date.now()), auth = getAuth(app);
  try { const cred = await signInWithEmailAndPassword(auth, m.email, senha); if (cred.user.uid !== m.uid) throw new Error("outro usuario"); }
  catch (e) { deleteApp(app).catch(() => {}); throw e; }
  const f = getFirestore(app);
  sessao = { app, auth, f };
  const [bio, rs] = await Promise.all([getDoc(doc(f, "biometria", m.uid)), getDocs(query(collection(f, "ponto", m.uid, "registros"), orderBy("em", "desc"), limit(10)))]);
  const regs = rs.docs.map((d) => { const x = d.data(); return { tipo: x.tipo, ms: x.em.toMillis() }; });
  dlg.close();
  const verif = previo || (bio.exists() && validoModelo(bio.data().descritor) ? await passoVerificar(m, bio.data().descritor, true) : await passoCadastrar(m));
  if (!verif) return inicio();
  acoes(m, regs, verif);
}

// ---------- telas de escolha ----------
function pergunta(html, botoes) {
  return new Promise((ok) => {
    tela.innerHTML = `${html}<div class="grid gap-4 max-w-xl mx-auto mt-6">${botoes.map(([id, rot, sec]) => `<button class="k-acao ${sec ? "sec" : ""}" data-r="${id}">${rot}</button>`).join("")}</div>`;
    tela.querySelectorAll("[data-r]").forEach((b) => b.addEventListener("click", () => ok(b.dataset.r)));
  });
}
const semFacial = (quadroUltimo, dist) => ({ metodo: "senha", dist, quadro: quadroUltimo });

// ---------- verificar o rosto de quem já cadastrou ----------
async function passoVerificar(m, modelo, comSenha = false) {
  for (;;) {
    let f; try { f = await carregarModelos(); } catch (e) { console.error(e); return decisaoSemCamera(m, "Não foi possível carregar o reconhecimento facial (internet?)."); }
    tela.innerHTML = `<h2 class="text-3xl mb-3" style="font-family:var(--display)">${esc(m.nome.toUpperCase())}, OLHE PARA A CÂMERA</h2><div id="cam"></div><p id="camMsg" class="text-xl mt-3">Procurando o rosto…</p><button id="soSenha" class="mt-4 underline">Não consigo / continuar só com a senha</button>`;
    let cam, cancela = false; $("soSenha").onclick = () => { cancela = true; };
    try { cam = await abrirCamera($("cam")); } catch (e) { console.error(e); return decisaoSemCamera(m, "Não foi possível abrir a câmera. Libere a permissão da câmera para este site."); }
    const fim = Date.now() + 15000; let melhor = null, ultimo = null;
    while (Date.now() < fim && !cancela) {
      const r = await lerRosto(f, cam.v);
      if (r) {
        const d = distancia(r.d, modelo); ultimo = quadro(cam.v); if (melhor === null || d < melhor) melhor = d;
        if (d < LIMIAR) { cam.parar(); return { metodo: comSenha ? "facial+senha" : "facial", dist: d, quadro: ultimo }; }
        $("camMsg").textContent = "Ainda não reconheci. Aproxime o rosto e olhe de frente.";
      }
      await dorme(450);
    }
    cam.parar();
    const r = await pergunta(`<h2 class="text-3xl" style="font-family:var(--display)">ROSTO NÃO RECONHECIDO</h2><p class="text-xl mt-2">Você pode tentar de novo. Se não der, registre só com a senha: o registro fica marcado para os sócios conferirem.</p>`,
      [["de novo", "Tentar de novo"], ["senha", "Continuar só com a senha", true], ["cancelar", "Cancelar", true]]);
    if (r === "de novo") continue;
    if (r === "senha") return semFacial(ultimo, melhor);
    return null;
  }
}
async function decisaoSemCamera(m, motivo) {
  const r = await pergunta(`<h2 class="text-3xl" style="font-family:var(--display)">SEM RECONHECIMENTO FACIAL</h2><p class="text-xl mt-2">${esc(motivo)}</p><p class="mt-2">Você pode registrar só com a senha: o registro fica marcado para os sócios conferirem.</p>`, [["senha", "Continuar só com a senha"], ["cancelar", "Cancelar", true]]);
  return r === "senha" ? semFacial(null, null) : null;
}

// ---------- primeiro acesso: termo + cadastro do rosto ----------
async function passoCadastrar(m) {
  const r = await pergunta(`<h2 class="text-3xl mb-3" style="font-family:var(--display)">CADASTRO DO ROSTO · ${esc(m.nome.toUpperCase())}</h2>
    <div class="text-left max-w-2xl mx-auto text-lg" style="line-height:1.5;max-height:46vh;overflow:auto;border:2px solid rgba(244,241,230,.4);border-radius:16px;padding:16px">
      <p><b>Termo de consentimento (resumo).</b> A ALT BURGUER vai guardar um <b>modelo matemático do seu rosto</b> (uma sequência de números, que <b>não é uma foto</b>) e vai tirar uma <b>foto de evidência com data e hora</b> a cada registro de ponto.</p>
      <p class="mt-2"><b>Para quê:</b> só para confirmar que é você quem bate o ponto e evitar fraudes. Nada além disso.</p>
      <p class="mt-2"><b>Quem vê:</b> o modelo fica protegido no sistema; as fotos ficam no Google Drive da empresa, com acesso dos sócios e responsáveis.</p>
      <p class="mt-2"><b>Seus direitos:</b> você pode pedir acesso, correção ou exclusão do modelo do rosto e <b>retirar o consentimento quando quiser</b>, sem punição: nesse caso você bate o ponto só com a senha, com conferência de um responsável.</p>
      <p class="mt-2">O <b>termo completo, impresso</b>, deve ser assinado por você e pela empresa.</p></div>`,
    [["aceito", "Li e concordo: cadastrar meu rosto"], ["recuso", "Não concordo (registrar só com a senha)", true], ["cancelar", "Cancelar", true]]);
  if (r === "cancelar") return null;
  if (r === "recuso") return semFacial(null, null);
  let f; try { f = await carregarModelos(); } catch (e) { console.error(e); return decisaoSemCamera(m, "Não foi possível carregar o reconhecimento facial (internet?)."); }
  for (;;) {
    tela.innerHTML = `<h2 class="text-3xl mb-3" style="font-family:var(--display)">OLHE PARA A CÂMERA, DE FRENTE</h2><div id="cam"></div><p id="camMsg" class="text-xl mt-3">Preparando…</p>`;
    let cam; try { cam = await abrirCamera($("cam")); } catch (e) { console.error(e); return decisaoSemCamera(m, "Não foi possível abrir a câmera. Libere a permissão da câmera para este site."); }
    const amostras = [], fim = Date.now() + 25000; let ultimoQuadro = null;
    while (amostras.length < 4 && Date.now() < fim) {
      const r2 = await lerRosto(f, cam.v);
      if (r2 && r2.score >= 0.6) { amostras.push(r2.d); ultimoQuadro = quadro(cam.v); $("camMsg").textContent = `Capturando… ${amostras.length} de 4`; await dorme(700); }
      else { $("camMsg").textContent = "Procurando o rosto… tire boné e óculos escuros, com boa luz."; await dorme(400); }
    }
    cam.parar();
    if (amostras.length >= 3 && consistente(amostras)) {
      const modelo = mediaDescritores(amostras).map(arred4);
      await setDoc(doc(sessao.f, "biometria", m.uid), { descritor: modelo, versao: VERSAO_TERMO, criadoEm: serverTimestamp() });
      await setDoc(doc(sessao.f, "consentimentos", m.uid), { aceito: true, cadastrada: true, versao: VERSAO_TERMO, metodo: "tablet", nome: m.nome, em: serverTimestamp() });
      return { metodo: "facial+senha", dist: 0, quadro: ultimoQuadro };
    }
    const r3 = await pergunta(`<h2 class="text-3xl" style="font-family:var(--display)">NÃO FOI POSSÍVEL CADASTRAR</h2><p class="text-xl mt-2">O rosto não ficou nítido. Fique de frente, com boa luz e sem boné ou óculos escuros.</p>`,
      [["de novo", "Tentar de novo"], ["senha", "Continuar só com a senha", true], ["cancelar", "Cancelar", true]]);
    if (r3 === "de novo") continue;
    return r3 === "senha" ? semFacial(null, null) : null;
  }
}

// ---------- escolher e registrar ----------
function acoes(m, regs, verif) {
  const hoje = diaFortaleza(Date.now()), deHoje = regs.filter((r) => diaFortaleza(r.ms) === hoje).reverse(), prox = proximosTipos(regs[0] || null, Date.now());
  tela.innerHTML = `<h2 class="text-4xl mb-1" style="font-family:var(--display)">OLÁ, ${esc(m.nome.toUpperCase())}!</h2><p class="mb-5 text-lg" style="color:rgba(244,241,230,.75)">${verif.metodo === "senha" ? "Registro só com senha (ficará marcado)." : "Rosto confirmado."} O que você vai registrar?</p>
    <div class="grid gap-4 max-w-xl mx-auto">${prox.map((t, i) => `<button class="k-acao ${i ? "sec" : ""}" data-tipo="${t}">${TIPOS_PONTO[t]}</button>`).join("")}</div>
    ${deHoje.length ? `<p class="mt-6 text-lg">Hoje: ${deHoje.map((r) => `${TIPOS_PONTO[r.tipo]} <b>${horaFortaleza(r.ms)}</b>`).join(" · ")}</p>` : ""}
    <button class="mt-6 underline" id="naoSou">Não sou eu / cancelar</button>`;
  $("naoSou").onclick = inicio;
  volta = setTimeout(inicio, 40000);
  tela.querySelectorAll("[data-tipo]").forEach((b) => b.addEventListener("click", async () => {
    if (!navigator.onLine) return aviso("Sem internet. O ponto só pode ser registrado com internet, para valer a hora certa. Tente de novo quando voltar.");
    tela.querySelectorAll("button").forEach((x) => { x.disabled = true; }); clearTimeout(volta);
    const tipo = b.dataset.tipo;
    try {
      let foto = "";
      if (verif.quadro && driveConfigurado()) {   // foto de evidência com data e hora, PRIVADA no Drive
        $("naoSou").textContent = "Enviando a foto…";
        try { const fb = await prepararFoto(await blobDe(verif.quadro), { carimbo: true, texto: `${m.nome} · ${TIPOS_PONTO[tipo]}`, maxLado: 800 });
          foto = (await enviarParaDrive(fb, { pasta: "Ponto", nome: `${m.nome.replace(/\s+/g, "_")}_${tipo}`, privada: true })).url; } catch (e) { console.error("foto de evidência", e); }
      }
      const ref = await addDoc(collection(sessao.f, "ponto", m.uid, "registros"), { tipo, em: serverTimestamp(), origem: "quiosque", metodo: verif.metodo, verificacao: verif.metodo,
        distancia: verif.dist == null ? null : arred4(verif.dist), foto, semFoto: !foto, por: m.uid, porNome: m.nome, quiosque: tabletUid });
      const em = (await getDoc(ref)).data().em.toMillis();
      tela.innerHTML = `<div style="font-size:6rem">✔</div><h2 class="text-4xl" style="font-family:var(--display)">${TIPOS_PONTO[tipo].toUpperCase()} REGISTRADA</h2><p class="text-3xl mt-3">${horaFortaleza(em)}</p><p class="text-xl mt-2" style="color:rgba(244,241,230,.75)">${esc(m.nome)}, até a próxima!</p>`;
      fechaSessao(); volta = setTimeout(inicio, 6000);
    } catch (err) { console.error(err); aviso(traduzErro(err)); inicio(); }
  }));
}
function aviso(txt) { const t = $("toast"); t.textContent = txt; t.classList.remove("hidden"); setTimeout(() => t.classList.add("hidden"), 4500); }
