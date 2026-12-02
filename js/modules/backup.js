// Backup automático (Apps Script grava no Google Drive todo dia). Só sócios.
import { db, auth } from "../firebase.js";
import { traduzErro } from "../auth.js";
import { esc, toast, auditar, fmtData } from "../util.js";
import { DRIVE_URL } from "../drive-config.js";
import { iaConfigurada as scriptConfigurado } from "../core/nota-ia.js";
import { doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const MSG = {
  sa_nao_configurada: "A conta de serviço ainda não foi configurada no Apps Script (propriedade SA_JSON). Veja o guia da Fase 12.",
  backup_em_andamento: "Já existe um backup em andamento. Aguarde alguns minutos.",
  so_socios: "Só os sócios podem fazer backup."
};
const msgErro = (e) => MSG[e] || (/^sa_token/.test(e) ? "O Google recusou a conta de serviço (chave inválida ou apagada). Refaça a chave no guia." : /^firestore_403/.test(e) ? "A conta de serviço não tem permissão no Firestore. Confira o papel 'Leitor do Cloud Datastore' no guia." : `Falhou: ${e}`);

async function chamar(acao) {
  if (!scriptConfigurado()) throw new Error("O Apps Script ainda não foi configurado (drive-config.js).");
  const token = await auth.currentUser.getIdToken();
  const r = await fetch(DRIVE_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ acao, token }) });
  return r.json();
}

export async function render(el, { perfil }) {
  let st = null, arquivos = null;
  el.innerHTML = `<div id="raiz" style="max-width:46rem">
    <div class="card mb-4" id="status"></div>
    <div class="flex flex-wrap gap-3 mb-4"><button class="btn" data-act="agora">Fazer backup agora</button><button class="btn-alt" data-act="lista">Ver backups no Drive</button></div>
    <div id="lista"></div>
    <div class="card mt-4"><h3 class="h2">Como funciona</h3>
      <ul class="text-sm text-ink/80 mt-2 space-y-1" style="list-style:disc;padding-left:1.2rem">
        <li>Todo dia, por volta das 3h, o Apps Script copia todos os dados do sistema para um arquivo na pasta <b>ALT BURGUER - Backups</b> do Drive do dono do script.</li>
        <li>Mantém os <b>30 mais recentes</b>; os mais antigos vão para a lixeira do Drive.</li>
        <li><b>Não inclui os modelos de rosto</b> (biometria). Se perder, as pessoas recadastram no tablet.</li>
        <li>Compartilhe a pasta com o outro sócio no Drive. Restaurar dados é feito com ajuda (veja o guia).</li>
      </ul></div></div>`;
  const raiz = el.querySelector("#raiz");
  const pintar = () => {
    const ok = st?.ok === true, ago = st?.em?.toMillis?.() ?? 0, idade = ago ? (Date.now() - ago) / 36e5 : null;
    raiz.querySelector("#status").innerHTML = !st ? '<p class="text-ink/70">Nenhum backup feito ainda. Configure e clique em "Fazer backup agora".</p>'
      : `<div class="flex items-start gap-3"><h3 class="h2 flex-1">Último backup</h3><span class="tag ${ok && idade < 30 ? "ok" : "bad"}">${ok ? (idade < 30 ? "em dia" : "atrasado") : "FALHOU"}</span></div>
        <p class="mt-1"><b>${fmtData(st.em)}</b></p>${ok ? `<p class="text-sm text-ink/70">${esc(st.nome)} · ${st.docs} registros · ${st.kb} KB</p>` : `<p class="text-sm font-semibold mt-1">${esc(msgErro(st.erro || ""))}</p>`}`;
  };
  const unsub = onSnapshot(doc(db, "config", "backup"), (s) => { st = s.exists() ? s.data() : null; pintar(); }, (e) => { console.error(e); toast(traduzErro(e)); });
  pintar();
  raiz.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    b.disabled = true; const t0 = b.textContent;
    try {
      if (b.dataset.act === "agora") {
        b.textContent = "Fazendo backup... (até 1 minuto)";
        const r = await chamar("backup");
        if (!r.ok) throw new Error(msgErro(r.erro || ""));
        await auditar(perfil, "backup_manual", `${r.docs} registros, ${r.kb} KB`);
        toast(`Backup feito: ${r.docs} registros.`); arquivos = null;
      } else { const r = await chamar("backup_lista"); if (!r.ok) throw new Error(msgErro(r.erro || "")); arquivos = r.arquivos; }
      if (arquivos !== null || b.dataset.act === "lista") raiz.querySelector("#lista").innerHTML = (arquivos || []).length ? `<div class="card"><table><tr><th>Arquivo</th><th>Tamanho</th><th></th></tr>${arquivos.map((a) => `<tr><td>${esc(a.nome.replace("backup-alt-burguer-", "").replace(".json", ""))}</td><td>${a.kb} KB</td><td><a class="underline text-brand-dark" href="${esc(a.url)}" target="_blank" rel="noopener">abrir no Drive</a></td></tr>`).join("")}</table></div>` : '<div class="card">Nenhum arquivo de backup no Drive ainda.</div>';
    } catch (err) { console.error(err); toast(err.message?.length < 160 ? err.message : traduzErro(err)); } finally { b.disabled = false; b.textContent = t0; }
  });
  return () => unsub();
}
