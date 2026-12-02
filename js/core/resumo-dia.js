// Resumo do dia para os sócios/gerente (funções puras). valores=false (gerente) esconde tudo que é dinheiro.
const brl = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dBR = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");
const n = (q, s, p) => `${q} ${q === 1 ? s : p}`;

// d: { dia, fechamento|null, prejuizos[], rotinasExec[], tarefas[], ponto[{nome,status,atrasoMin,extraMin}], compras[], contas[] }
export function montarResumo(d, { valores = true, hoje = d.dia } = {}) {
  const S = [];
  const f = d.fechamento;
  S.push({ titulo: "Caixa", itens: !f || f.status === "reaberto" ? [hoje === d.dia ? "Caixa ainda não fechado." : "Caixa NÃO foi fechado neste dia."] :
    [valores ? `Vendas: ${brl(f.totalBruto)} (líquido ${brl(f.totalLiquido)})` : "Dia fechado.", f.diferenca ? `Diferença no caixa: ${valores ? brl(f.diferenca) : "houve diferença"}${f.obs ? ` — ${f.obs}` : ""}` : "Caixa conferiu, sem diferença."] });
  const pr = (d.prejuizos || []).filter((p) => !p.sem);
  S.push({ titulo: "Prejuízos", itens: pr.length ? [n(pr.length, "relato", "relatos"), ...pr.slice(0, 5).map((p) => `${p.tipo}: ${String(p.descricao || "").slice(0, 70)}${valores && p.valor ? ` (${brl(p.valor)})` : ""}`)] : ["Nenhum prejuízo relatado."] });
  const ex = d.rotinasExec || [], feitas = ex.filter((e) => e.concluida), abertas = ex.filter((e) => !e.concluida);
  S.push({ titulo: "Rotinas", itens: ex.length ? [`${feitas.length} de ${ex.length} concluídas`, ...abertas.map((e) => `Pendente: ${e.nome}`)] : ["Nenhuma rotina iniciada."] });
  const po = d.ponto || [], falta = po.filter((p) => p.status === "falta" || p.status === "nao_chegou"), atr = po.filter((p) => p.status === "atraso"), extra = po.filter((p) => p.extraMin > 0);
  S.push({ titulo: "Equipe e ponto", itens: po.length ? [`${po.filter((p) => ["ok", "atraso"].includes(p.status)).length} presentes de ${po.filter((p) => ["ok", "atraso", "falta", "nao_chegou", "aguardando"].includes(p.status)).length} escalados`,
    ...falta.map((p) => `${p.status === "falta" ? "Faltou" : "Ainda não chegou"}: ${p.nome}`), ...atr.map((p) => `Atraso: ${p.nome} (${p.atrasoMin} min)`), ...extra.map((p) => `Hora extra: ${p.nome} (${Math.floor(p.extraMin / 60)}h${String(p.extraMin % 60).padStart(2, "0")})`)] : ["Sem escala cadastrada."] });
  const atrasadas = (d.tarefas || []).filter((t) => t.status !== "concluido" && t.prazo && t.prazo < d.dia);
  S.push({ titulo: "Tarefas", itens: atrasadas.length ? [n(atrasadas.length, "tarefa atrasada", "tarefas atrasadas"), ...atrasadas.slice(0, 4).map((t) => t.titulo)] : ["Nenhuma tarefa atrasada."] });
  if (valores) {
    const cp = d.compras || [];
    S.push({ titulo: "Compras", itens: cp.length ? [`${n(cp.length, "compra", "compras")}: ${brl(cp.reduce((s, c) => s + (c.total || 0), 0))}`] : ["Nenhuma compra lançada."] });
    const venc = (d.contas || []).filter((c) => c.status !== "paga" && c.vencimento <= d.dia);
    S.push({ titulo: "Contas a pagar", itens: venc.length ? [`${n(venc.length, "conta vencida ou vencendo hoje", "contas vencidas ou vencendo hoje")}: ${brl(venc.reduce((s, c) => s + c.valor, 0))}`] : ["Nenhuma conta vencida."] });
  }
  const texto = `*RESUMO DO DIA ${dBR(d.dia)} · ALT BURGUER*\n` + S.map((s) => `\n*${s.titulo}*\n` + s.itens.map((i) => `• ${i}`).join("\n")).join("\n");
  return { secoes: S, texto };
}
