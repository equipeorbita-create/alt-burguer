import { db, auth, firebaseConfig } from "../firebase.js";
import { traduzErro, recuperarSenha } from "../auth.js";
import { esc, toast, auditar, PAPEIS } from "../util.js";
import { DRIVE_URL } from "../drive-config.js";
import { iaConfigurada } from "../core/nota-ia.js";
import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  collection, getDocs, doc, setDoc, updateDoc, query, orderBy, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const opcoes = (sel) =>
  Object.entries(PAPEIS).map(([k, v]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${v}</option>`).join("");

// O que muda para a pessoa em cada perfil (aparece na confirmação da troca)
const EFEITO_PAPEL = {
  admin: "Terá acesso total: preços, custos, financeiro e usuários.",
  gerente: "Cuida da operação, confere compras e fecha o caixa, sem acesso ao financeiro.",
  funcionario: "Consulta e executa a operação, sem acesso à gestão.",
  quiosque: "Esta conta só abrirá a tela de ponto. Não use para uma pessoa."
};

const fmtCadastro = (ts) => (ts?.toDate ? ts.toDate().toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza" }) : "—");
const confere = (u) => u.papel === "gerente" || (u.papel === "funcionario" && u.conferente);

// Cria o login usando um segundo app do Firebase, para não deslogar o sócio atual.
async function criarLogin(email, senha) {
  const sec = initializeApp(firebaseConfig, "sec" + Date.now());
  try {
    const a = getAuth(sec);
    const cred = await createUserWithEmailAndPassword(a, email, senha);
    await signOut(a).catch(() => {}); // o login já existe: uma falha aqui não pode perder o uid
    return cred.user.uid;
  } finally {
    await deleteApp(sec).catch(() => {});
  }
}

const DOMINIO_EMAIL = "grupoaltfood.com";

const MSG_EXCLUIR = {
  so_socios: "Só os sócios podem excluir usuários.",
  proprio: "Você não pode excluir a si mesmo.",
  e_socio: "Sócio não pode ser excluído aqui. Mude o perfil antes, se for mesmo necessário.",
  tem_ponto: "Esta pessoa tem registros de ponto, que precisam ser guardados. Use Desativar em vez de Excluir.",
  nao_autorizado: "Sessão expirada. Saia e entre de novo."
};

// A exclusão do login precisa de permissão de administrador, então passa pelo Apps Script (que confere se quem pede é sócio).
async function excluirNoServidor(uid) {
  if (!iaConfigurada()) throw new Error("Configure o Apps Script (drive-config.js) para excluir usuários.");
  const token = await auth.currentUser.getIdToken();
  let j;
  try {
    const r = await fetch(DRIVE_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ acao: "excluir_usuario", token, uid }) });
    j = await r.json();
  } catch (e) { throw new Error("Sem conexão com o servidor. Verifique a internet e tente de novo."); }
  if (!j.ok) throw new Error(MSG_EXCLUIR[j.erro] || "Não foi possível excluir (" + j.erro + "). Veja o guia da Fase 17B.");
}

export async function render(el, { perfil }) {
  let lista = [];
  let pendente = null; // login já criado cujo perfil ainda não foi gravado: { uid, email }

  el.innerHTML = `
    <div class="card overflow-x-auto">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 class="h2">Equipe</h2>
        <button type="button" id="abrirNovo" class="btn">Novo usuário</button>
      </div>
      <div id="lista"></div>
    </div>

    <dialog id="dNovo" aria-labelledby="tNovo"><form id="novo" class="space-y-4">
      <h2 class="h2" id="tNovo">Novo usuário</h2>
      <label>Nome<input name="nome" required class="input" autocomplete="off"></label>
      <label>E-mail
        <span class="flex items-stretch" style="margin-top:6px">
          <input name="prefixo" required class="input" style="margin:0;border-radius:var(--r) 0 0 var(--r);min-width:0;flex:1 1 0;width:auto" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="Começo do e-mail" aria-describedby="ajudaEmail">
          <span class="flex items-center px-3 text-sm font-semibold" style="background:var(--surface-2);border:1px solid var(--line-strong);border-left:0;border-radius:0 var(--r) var(--r) 0;white-space:nowrap">@${DOMINIO_EMAIL}</span>
        </span>
      </label>
      <p id="ajudaEmail" class="text-xs text-ink/70">Digite só o começo: <b>maria</b> vira maria@${DOMINIO_EMAIL}.</p>
      <label>Senha temporária<input name="senha" type="text" minlength="6" required class="input" autocomplete="off" aria-describedby="ajudaSenha"></label>
      <p id="ajudaSenha" class="text-xs text-ink/70">Mínimo de 6 caracteres. Passe por um canal seguro; a pessoa pode trocar pelo "Esqueci minha senha" no login.</p>
      <label>Perfil<select name="papel" class="input">${opcoes("funcionario")}</select></label>
      <p id="erroNovo" role="alert" class="text-sm font-semibold" style="color:var(--bad)"></p>
      <div class="flex gap-3 justify-end"><button type="button" data-fechar class="btn-alt">Cancelar</button><button id="salvarNovo" class="btn">Criar usuário</button></div>
    </form></dialog>

    <dialog id="dMais" aria-labelledby="tMais"></dialog>`;

  const $ = (s) => el.querySelector(s);
  const dNovo = $("#dNovo"), dMais = $("#dMais"), fNovo = $("#novo");

  // A lista é redesenhada após cada ação: devolve o foco ao controle equivalente.
  const focar = (sel) => ($(sel) || $("#abrirNovo"))?.focus();

  async function carregar() {
    if (!lista.length) $("#lista").innerHTML = `<div class="skel" style="height:220px"></div><span class="sr" role="status">Carregando…</span>`;
    try {
      const snap = await getDocs(query(collection(db, "usuarios"), orderBy("nome")));
      lista = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      desenhar();
    } catch (err) {
      console.error(err);
      const alvo = $("#lista");
      if (alvo) alvo.innerHTML = `<div class="vazio" role="alert"><p class="mb-3">Não foi possível carregar a equipe. ${esc(traduzErro(err))}</p><button type="button" class="btn-alt" data-tentar>Tentar de novo</button></div>`;
    }
  }

  function desenhar() {
    const alvo = $("#lista");
    if (!alvo) return; // a pessoa já saiu desta tela
    alvo.innerHTML = `
      <table>
        <tr><th>Nome</th><th>Perfil</th><th>Situação</th><th>Criado em</th><th aria-label="Ações"></th></tr>
        ${lista.map((u) => {
          const eu = u.id === auth.currentUser.uid;
          return `<tr>
            <td><b>${esc(u.nome)}</b>${eu ? ` <span class="tag">Você</span>` : ""}<br><small class="text-ink/70" style="overflow-wrap:anywhere">${esc(u.email)}</small></td>
            <td>${eu ? esc(PAPEIS[u.papel] || u.papel) : `<select class="input" style="margin:0;padding:8px 38px 8px 10px;min-width:12.5rem" data-act="papel" data-id="${u.id}" aria-label="Perfil de ${esc(u.nome)}">${opcoes(u.papel)}</select>`}</td>
            <td><span class="inline-flex flex-wrap gap-1"><span class="tag ${u.ativo ? "ok" : "bad"}">${u.ativo ? "Ativo" : "Desativado"}</span>${confere(u) ? `<span class="tag info">Conferente</span>` : ""}</span></td>
            <td class="text-ink/70 whitespace-nowrap">${fmtCadastro(u.criadoEm)}</td>
            <td><div class="flex gap-2">
              <button type="button" class="btn-alt" data-act="reset" data-id="${u.id}" aria-label="Redefinir senha de ${esc(u.nome)}">Redefinir senha</button>
              ${eu ? "" : `<button type="button" class="btn-alt" data-mais data-id="${u.id}" aria-haspopup="dialog" aria-label="Mais ações para ${esc(u.nome)}">Mais</button>`}
            </div></td></tr>`;
        }).join("")}
      </table>`;
  }

  function abrirMais(u) {
    const acao = (act, classe, rotulo, texto) => `
      <div class="flex flex-wrap items-center justify-between gap-3" style="padding:14px 0;border-top:1px solid var(--line)">
        <p class="text-sm" style="flex:1 1 13rem;margin:0">${texto}</p>
        <button type="button" class="${classe}" data-act="${act}" data-id="${u.id}">${rotulo}</button>
      </div>`;
    dMais.innerHTML = `
      <h2 class="h2" id="tMais">${esc(u.nome)}</h2>
      <p class="text-sm text-ink/70 mb-3" style="overflow-wrap:anywhere">${esc(u.email)}</p>
      ${u.papel !== "funcionario" ? "" : u.conferente
        ? acao("conf", "btn-alt", "Remover conferente", "Hoje confere os recebimentos do estoque.")
        : acao("conf", "btn-alt", "Tornar conferente", "Libera a conferência dos recebimentos do estoque.")}
      ${u.ativo
        ? acao("toggle", "btn-alt", "Desativar", "Bloqueia o acesso e mantém os registros. Dá para reativar depois.")
        : acao("toggle", "btn-alt", "Reativar", "Devolve o acesso ao sistema com o perfil atual.")}
      ${u.papel === "admin"
        ? `<p class="text-sm text-ink/70" style="padding:14px 0;border-top:1px solid var(--line);margin:0">Sócio não pode ser excluído. Mude o perfil antes, se for mesmo necessário.</p>`
        : acao("excluir", "btn-danger", "Excluir", "Apaga o login de vez. Não funciona para quem tem registro de ponto.")}
      <div class="flex justify-end mt-3"><button type="button" class="btn-alt" data-fechar autofocus>Fechar</button></div>`;
    dMais.showModal();
  }

  $("#abrirNovo").addEventListener("click", () => dNovo.showModal());
  [dNovo, dMais].forEach((d) => d.addEventListener("click", (e) => { if (e.target.closest("[data-fechar]")) d.close(); }));

  fNovo.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("#salvarNovo"), erro = $("#erroNovo");
    const d = Object.fromEntries(new FormData(fNovo));
    const email = `${d.prefixo.trim().split("@")[0].toLowerCase()}@${DOMINIO_EMAIL}`;   // aceita colar o e-mail inteiro: só vale o começo
    erro.textContent = "";
    if (!/^[a-z0-9._-]+$/.test(email.split("@")[0])) {
      erro.textContent = "Use só letras, números, ponto, hífen ou _ no começo do e-mail.";
      fNovo.elements.prefixo.focus();
      return;
    }
    btn.disabled = true;
    btn.textContent = "Salvando…";
    try {
      if (!pendente) pendente = { uid: await criarLogin(email, d.senha), email };
      await setDoc(doc(db, "usuarios", pendente.uid), {
        nome: d.nome.trim(), email: pendente.email, papel: d.papel, ativo: true, criadoEm: serverTimestamp()
      });
      const { uid } = pendente;
      pendente = null;
      await auditar(perfil, "usuario_criado", `${d.nome.trim()} (${d.papel})`);
      fNovo.reset();
      dNovo.close();
      toast("Usuário criado.");
      await carregar();
      focar(`[data-mais][data-id="${uid}"]`);
    } catch (err) {
      console.error(err);
      erro.textContent = pendente
        ? `O login foi criado, mas o perfil não foi salvo. ${traduzErro(err)} Toque em "Concluir cadastro" antes de sair desta tela.`
        : traduzErro(err);
    } finally {
      // com o login já criado, e-mail e senha não mudam mais: a nova tentativa grava só o perfil
      fNovo.elements.prefixo.readOnly = fNovo.elements.senha.readOnly = !!pendente;
      btn.textContent = pendente ? "Concluir cadastro" : "Criar usuário";
      btn.disabled = false;
    }
  });

  $("#lista").addEventListener("click", async (e) => {
    if (e.target.closest("[data-tentar]")) { await carregar(); focar("#lista button"); return; }
    const b = e.target.closest("button[data-id]");
    if (!b) return;
    const u = lista.find((x) => x.id === b.dataset.id);
    if ("mais" in b.dataset) return abrirMais(u);
    if (b.dataset.act !== "reset") return;
    b.disabled = true;
    try {
      await recuperarSenha(u.email);
      await auditar(perfil, "senha_redefinicao_enviada", u.nome);
      toast("E-mail de redefinição enviado.");
    } catch (err) {
      console.error(err);
      toast(traduzErro(err));
    } finally {
      b.disabled = false;
      if (document.activeElement === document.body) b.focus();
    }
  });

  dMais.addEventListener("click", async (e) => {
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    const u = lista.find((x) => x.id === b.dataset.id), act = b.dataset.act;
    if (act === "toggle" && u.ativo && !confirm(`Desativar ${u.nome}?\n\nA pessoa perde o acesso ao sistema. Os registros são mantidos e você pode reativar depois.`)) return;
    if (act === "excluir" && !confirm(`Excluir ${u.nome} (${u.email})?\n\nO login, o rosto cadastrado e as preferências serão apagados e não voltam.\nSe a pessoa tem registros de ponto, o sistema não exclui (use Desativar).`)) return;
    const botoes = dMais.querySelectorAll("button[data-act]");
    botoes.forEach((x) => { x.disabled = true; });
    b.textContent = act === "excluir" ? "Excluindo…" : "Salvando…";
    let msg;
    try {
      if (act === "toggle") {
        await updateDoc(doc(db, "usuarios", u.id), { ativo: !u.ativo });
        await auditar(perfil, u.ativo ? "usuario_desativado" : "usuario_reativado", u.nome);
        msg = u.ativo ? "Usuário desativado." : "Usuário reativado.";
      } else if (act === "conf") {
        await updateDoc(doc(db, "usuarios", u.id), { conferente: !u.conferente });
        await auditar(perfil, u.conferente ? "conferente_removido" : "conferente_definido", u.nome);
        msg = u.conferente ? "Deixou de conferir recebimentos." : "Agora confere os recebimentos do estoque.";
      } else if (act === "excluir") {
        let falha = "";
        try { await excluirNoServidor(u.id); } catch (er) { falha = er.message; }
        if (!falha) await auditar(perfil, "usuario_excluido", `${u.nome} (${u.email})`);
        msg = falha || "Usuário excluído.";
      }
    } catch (err) {
      console.error(err);
      msg = traduzErro(err);
    }
    dMais.close(); // o aviso fica atrás da janela: fecha antes de mostrar
    toast(msg);
    await carregar();
    focar(`[data-mais][data-id="${u.id}"]`);
  });

  $("#lista").addEventListener("change", async (e) => {
    const s = e.target.closest("select[data-act='papel']");
    if (!s) return;
    const u = lista.find((x) => x.id === s.dataset.id), novo = s.value;
    if (!navigator.onLine) { s.value = u.papel; toast("Sem conexão com a internet."); return; }
    if (!confirm(`Mudar ${u.nome} de "${PAPEIS[u.papel] || u.papel}" para "${PAPEIS[novo]}"?\n\n${EFEITO_PAPEL[novo]}`)) { s.value = u.papel; return; }
    s.disabled = true;
    try {
      await updateDoc(doc(db, "usuarios", u.id), { papel: novo });
      await auditar(perfil, "usuario_perfil_alterado", `${u.nome}: ${u.papel} → ${novo}`);
      toast("Perfil atualizado.");
    } catch (err) {
      console.error(err);
      toast(traduzErro(err));
    }
    await carregar();
    focar(`select[data-id="${u.id}"]`);
  });

  await carregar();
}
