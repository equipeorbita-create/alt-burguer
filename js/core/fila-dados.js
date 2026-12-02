// Guarda a fila no aparelho (localStorage, por usuário) e envia ao Firebase quando a internet volta.
import { db } from "../firebase.js";
import { auditar } from "../util.js";
import { baixarPEPS } from "./estoque.js";
import { execId } from "./rotinas.js";
import { novoCmd, processar, pendentesDe, tentarDeNovo, descartar } from "./fila.js";
import { collection, doc, getDoc, getDocs, setDoc, addDoc, runTransaction, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const chave = () => "alt_fila_v1";
const ler = () => { try { return JSON.parse(localStorage.getItem(chave()) || "[]"); } catch (e) { return []; } };
const gravar = (l) => { try { localStorage.setItem(chave(), JSON.stringify(l)); } catch (e) { throw new Error("FILA_CHEIA"); } window.dispatchEvent(new CustomEvent("alt-fila")); };
const quando = (ms) => new Date(ms).toLocaleString("pt-BR", { timeZone: "America/Fortaleza", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const dia = (ms) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/Fortaleza" });

export const filaDe = (uid) => pendentesDe(ler(), uid);
export function filaAdd(perfil, tipo, dados) { const c = novoCmd(tipo, dados, perfil.uid, Date.now()); gravar([...ler(), c]); return c; }
export const filaRetry = (id) => gravar(tentarDeNovo(ler(), id));
export const filaDescartar = (id) => gravar(descartar(ler(), id));

async function baixaServidor(perfil, d, tipo, motivo, obs, criadoEm) {
  const s = await getDoc(doc(db, "insumos", d.insumoId));
  if (!s.exists()) throw new Error("INSUMO_SUMIU");
  const lotes = (await getDocs(query(collection(db, "lotes"), where("insumoId", "==", d.insumoId)))).docs.map((x) => ({ id: x.id, ...x.data() })).filter((l) => l.qtdAtual > 0);
  await baixarPEPS({ insumo: { id: s.id, ...s.data() }, qtd: d.qtd, tipo, motivo, obs: `${obs ? obs + " " : ""}[feito offline em ${quando(criadoEm)}]`.slice(0, 200), perfil, lotes });
}

function executor(perfil) {
  return async (c) => {
    const d = c.dados;
    if (c.tipo === "baixa") return baixaServidor(perfil, d, d.motivo === "descarte" ? "descarte" : "baixa", d.motivo, d.obs, c.criadoEm);
    if (c.tipo === "rotina_item") {
      const ref = doc(db, "rotinas_exec", execId(d.rotinaId, d.data)), em = new Date(c.criadoEm).toISOString();
      return runTransaction(db, async (tx) => {
        const s = await tx.get(ref), base = s.exists() ? s.data() : { rotinaId: d.rotinaId, data: d.data, nome: d.nome, itens: d.itens.map((i) => ({ texto: i.texto, exigeFoto: !!i.exigeFoto, feito: false })) };
        const itens = base.itens.map((i, n) => (n === d.k ? { ...i, feito: d.feito, por: d.feito ? perfil.uid : "", porNome: d.feito ? perfil.nome : "", em: d.feito ? em : "", foto: "" } : i));
        const todos = itens.every((i) => i.feito);
        tx.set(ref, { ...base, itens, concluida: todos, concluidaPor: todos ? perfil.nome : "", concluidaEm: todos ? em : "", atualizadoEm: serverTimestamp() });
      });
    }
    if (c.tipo === "prejuizo") {
      let baixa = false;
      if (d.insumoId && d.qtd && d.baixa) { try { await baixaServidor(perfil, { insumoId: d.insumoId, qtd: d.qtd }, "descarte", "descarte", `Prejuízo reportado: ${d.tipo}`, c.criadoEm); baixa = true; } catch (e) { if (/network|unavailable/i.test(`${e?.code} ${e?.message}`)) throw e; } }
      await addDoc(collection(db, "prejuizos"), { data: dia(c.criadoEm), tipo: d.tipo, descricao: `${d.descricao} [registrado offline em ${quando(c.criadoEm)}]`.slice(0, 300), sem: false, insumoId: d.insumoId || "", insumoNome: d.insumoNome || "", qtdTexto: d.qtdTexto || "", baixaRegistrada: baixa,
        foto: "", valor: null, status: "novo", reportadoPor: perfil.uid, reportadoPorNome: perfil.nome, criadoEm: serverTimestamp() });
      return auditar(perfil, "prejuizo_reportado", `${d.tipo} (offline): ${String(d.descricao).slice(0, 70)}`).catch(() => {});
    }
    if (c.tipo === "sem_prejuizo") return setDoc(doc(db, "prejuizos", `sem_${perfil.uid}_${dia(c.criadoEm)}`), { data: dia(c.criadoEm), tipo: "Sem prejuízo", descricao: "Informou que não houve prejuízo", sem: true, status: "visto", reportadoPor: perfil.uid, reportadoPorNome: perfil.nome, criadoEm: serverTimestamp() });
    throw new Error("TIPO_DESCONHECIDO");
  };
}

let rodando = false;
export async function sincronizar(perfil) {
  if (rodando || !navigator.onLine || !filaDe(perfil.uid).some((c) => c.status === "pendente")) return null;
  rodando = true;
  try { const r = await processar(ler(), perfil.uid, executor(perfil), (l) => { try { localStorage.setItem(chave(), JSON.stringify(l)); } catch (e) { /* segue */ } }); gravar(r.lista); return r; }
  finally { rodando = false; }
}
