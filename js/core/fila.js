// Fila de ações feitas sem internet (Fase 13B). Funções puras: guardam a ordem, tentam enviar uma a uma e separam
// "falta de internet" (tenta de novo depois) de "erro de verdade" (marca como falhou e mostra para a pessoa decidir).
export const TIPOS_FILA = { baixa: "Saída de estoque", rotina_item: "Item de rotina", prejuizo: "Relato de prejuízo", sem_prejuizo: "Sem prejuízo hoje" };

export const novoCmd = (tipo, dados, uid, agoraMs, sorteio = Math.random()) =>
  ({ id: `${agoraMs}_${Math.floor(sorteio * 1e6)}`, tipo, uid, dados, criadoEm: agoraMs, status: "pendente", erro: "" });

export const ehErroDeRede = (e) => /network|unavailable|offline|failed to fetch|deadline|timeout|econn|load failed/i.test(`${e?.code || ""} ${e?.message || ""}`);

const ERROS = {
  SEM_ESTOQUE: "Não havia estoque suficiente no momento do envio.", ESTOQUE_MUDOU: "O estoque mudou durante o envio. Tente de novo.", QTD_INVALIDA: "Quantidade inválida.",
  INSUMO_SUMIU: "O insumo não existe mais.", "permission-denied": "Sem permissão para essa ação."
};
export const msgFalha = (e) => ERROS[e?.message] || ERROS[e?.code] || "Não foi possível enviar.";

// executor(cmd) envia uma ação (lança erro se falhar). salvar(lista) grava a fila logo depois de cada passo (evita enviar duas vezes se a página fechar).
export async function processar(lista, uid, executor, salvar = () => {}) {
  let atual = lista.map((c) => ({ ...c })), enviados = 0, falhas = 0, parou = false;
  for (const c of atual.filter((x) => x.uid === uid && x.status === "pendente")) {
    try { await executor(c); atual = atual.filter((x) => x.id !== c.id); enviados++; }
    catch (e) {
      if (ehErroDeRede(e)) { parou = true; break; }
      const i = atual.findIndex((x) => x.id === c.id); atual[i] = { ...atual[i], status: "falhou", erro: msgFalha(e) }; falhas++;
    }
    salvar(atual);
  }
  return { lista: atual, enviados, falhas, parou };
}
export const pendentesDe = (lista, uid) => lista.filter((c) => c.uid === uid);
export const tentarDeNovo = (lista, id) => lista.map((c) => (c.id === id ? { ...c, status: "pendente", erro: "" } : c));
export const descartar = (lista, id) => lista.filter((c) => c.id !== id);

export function resumo(c) {
  const d = c.dados || {};
  if (c.tipo === "baixa") return `${d.insumoNome}: −${String(d.qtd).replace(".", ",")} ${d.unidade || ""}`;
  if (c.tipo === "rotina_item") return `${d.nome}: ${d.itens?.[d.k]?.texto || "item"} (${d.feito ? "feito" : "desmarcado"})`;
  if (c.tipo === "prejuizo") return `${d.tipo}: ${String(d.descricao || "").slice(0, 50)}`;
  return "Informou que não houve prejuízo";
}
