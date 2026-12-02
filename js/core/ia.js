// Chamadas à IA pelo Apps Script (precisa de internet). A lógica pura fica em nota-ia.js.
import { auth } from "../firebase.js";
import { DRIVE_URL } from "../drive-config.js";
import { extrairJSON, normalizarLeitura, iaConfigurada } from "./nota-ia.js";

async function b64(blob) {
  const b = new Uint8Array(await blob.arrayBuffer()); let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}

// blob: imagem JPEG/PNG já reduzida ou PDF. Devolve { nf, avisos } no formato do XML.
export async function lerNotaComIA(blob, mime) {
  if (!iaConfigurada()) throw new Error("DRIVE_NAO_CONFIGURADO");
  const token = await auth.currentUser.getIdToken();
  let j;
  try {
    const r = await fetch(DRIVE_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ acao: "ler_nota", token, mime, dados: await b64(blob) }) });
    j = await r.json();
  } catch (e) { throw new Error("IA_FALHOU"); }
  if (!j.ok) throw new Error(j.erro === "ia_nao_configurada" ? "IA_NAO_CONFIGURADA" : j.erro === "limite" ? "IA_LIMITE" : "IA_FALHOU");
  return normalizarLeitura(extrairJSON(j.texto));
}

// Pergunta ao assistente. contexto = texto montado por core/assistente.js; historico = [{p, r}] das últimas perguntas.
export async function perguntarIA(pergunta, contexto, historico = []) {
  if (!iaConfigurada()) throw new Error("DRIVE_NAO_CONFIGURADO");
  const token = await auth.currentUser.getIdToken();
  let j;
  try {
    const r = await fetch(DRIVE_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ acao: "perguntar", token, pergunta, contexto, historico }) });
    j = await r.json();
  } catch (e) { throw new Error("IA_FALHOU"); }
  if (!j.ok) throw new Error(j.erro === "ia_nao_configurada" ? "IA_NAO_CONFIGURADA" : j.erro === "limite" ? "IA_LIMITE" : j.erro === "nao_liberado" ? "IA_NAO_LIBERADA" : "IA_FALHOU");
  return j.texto;
}
