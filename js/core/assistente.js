// Assistente de IA: monta, em texto compacto, os dados que a pessoa pode ver, para a IA responder só com base neles. Funções puras.
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const m = (n) => r2(n).toFixed(2).replace(".", ",");
const d = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || "") ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");
const q = (x) => (x === "" || x == null ? "" : String(r2(x)).replace(".", ","));
const t = (s) => String(s ?? "").replace(/[|\n\r]+/g, " ").trim().slice(0, 80);

export const MESES_PADRAO = 18;
export const LIMITE_CHARS = 240000;

// primeiro dia (AAAA-MM-DD) de N meses atrás
export function desdeData(hojeISO, meses = MESES_PADRAO) {
  let [a, mm] = hojeISO.split("-").map(Number); mm -= meses;
  while (mm < 1) { mm += 12; a -= 1; }
  return `${a}-${String(mm).padStart(2, "0")}-01`;
}

// secoes: [{titulo, cab, linhas:[texto]}]; se passar do limite, corta as linhas MAIS ANTIGAS (as listas vêm da mais antiga para a mais nova) de forma proporcional
export function montarTexto(secoes, limite = LIMITE_CHARS) {
  const tam = (s) => s.titulo.length + s.cab.length + s.linhas.reduce((x, l) => x + l.length + 1, 0) + 10;
  let total = secoes.reduce((x, s) => x + tam(s), 0), cortou = false;
  const out = secoes.map((s) => ({ ...s, linhas: [...s.linhas] }));
  if (total > limite) {
    cortou = true;
    const f = limite / total;
    for (const s of out) { let u = tam(s); const alvo = u * f; while (u > alvo && s.linhas.length) { u -= s.linhas.shift().length + 1; } }
  }
  const texto = out.map((s) => `## ${s.titulo}\n${s.cab}\n${s.linhas.join("\n")}`).join("\n\n");
  return { texto, cortou };
}

// dados: listas já carregadas do banco. completo=false (gerente) deixa de fora tudo que tem valor em dinheiro.
export function montarContexto(dados, { hoje, completo = true, limite = LIMITE_CHARS, meses = MESES_PADRAO } = {}) {
  const desde = desdeData(hoje, meses), ord = (a, b) => String(a.data || a.vencimento || "").localeCompare(String(b.data || b.vencimento || ""));
  const S = [];
  const ins = dados.insumos || [], nomeIns = Object.fromEntries(ins.map((i) => [i.id, i.nome]));
  const estoque = {}; (dados.lotes || []).forEach((l) => { estoque[l.insumoId] = (estoque[l.insumoId] || 0) + (Number(l.qtdAtual) || 0); });
  const custo = Object.fromEntries((dados.custos || []).map((c) => [c.id, c]));
  S.push({ titulo: "INSUMOS (estoque de hoje)", cab: completo ? "nome|unidade base|tamanho da embalagem|estoque atual|mínimo|preço da última compra por embalagem|custo por unidade base" : "nome|unidade base|estoque atual|mínimo",
    linhas: ins.filter((i) => i.ativo !== false).sort((a, b) => a.nome.localeCompare(b.nome)).map((i) => [t(i.nome), i.unidade, q(i.qtdEmbalagem), q(estoque[i.id] || 0), q(i.minimo), ...(completo ? [custo[i.id] ? m(custo[i.id].precoEmbalagem) : "", custo[i.id] ? String(r2(custo[i.id].custoUnitario * 10000) / 10000).replace(".", ",") : ""] : [])].join("|")) });
  S.push({ titulo: "PREJUÍZOS REGISTRADOS", cab: "data|tipo|descrição|insumo|quantidade|valor|quem", linhas: (dados.prejuizos || []).filter((p) => !p.sem && (p.data || "") >= desde).sort(ord)
    .map((p) => [d(p.data), t(p.tipo), t(p.descricao), t(p.insumoNome), t(p.qtdTexto), completo && p.valor != null ? m(p.valor) : "", t(p.reportadoPorNome)].join("|")) });
  if (completo) {
    S.push({ titulo: "COMPRAS DE INSUMOS (uma linha por item)", cab: "data|local/fornecedor|item|nº de embalagens|valor pago do item (R$)|nota", linhas: (dados.compras || []).filter((c) => (c.data || "") >= desde).sort(ord)
      .flatMap((c) => (c.itens || []).map((i) => [d(c.data), t(c.local), t(i.nome || nomeIns[i.insumoId]), q(i.qtdEmbalagens), m(i.valor), c.nfe?.numero || ""].join("|"))) });
    S.push({ titulo: "LANÇAMENTOS FINANCEIROS (despesas, entradas, retiradas...)", cab: "data|tipo|categoria|descrição|valor (R$)|quem pagou ou onde", linhas: (dados.lancamentos || []).filter((l) => (l.data || "") >= desde).sort(ord)
      .map((l) => [d(l.data), l.tipo, t(l.categoria), t(l.descricao), m(l.valor), l.cartaoId ? t(l.cartaoNome || "Cartão") : t(l.socioNome || l.canal || "Caixa")].join("|")) });
    S.push({ titulo: "FECHAMENTOS DO CAIXA (vendas por dia)", cab: "data|vendas brutas|taxas|líquido|diferença no caixa", linhas: (dados.fechamentos || []).filter((f) => f.status !== "reaberto" && (f.data || "") >= desde).sort(ord)
      .map((f) => [d(f.data), m(f.totalBruto), m(f.totalTaxas), m(f.totalLiquido), m(f.diferenca)].join("|")) });
    S.push({ titulo: "CONTAS A PAGAR", cab: "vencimento|descrição|fornecedor|categoria|valor|situação", linhas: (dados.contas || []).filter((c) => (c.vencimento || "") >= desde).sort(ord)
      .map((c) => [d(c.vencimento), t(c.descricao), t(c.fornecedor), t(c.categoria), m(c.valor), c.status === "paga" ? "paga" : "em aberto"].join("|")) });
  }
  const { texto, cortou } = montarTexto(S, limite);
  return { texto: `DATA DE HOJE: ${d(hoje)}\nPERÍODO DOS DADOS: desde ${d(desde)}\n\n${texto}`, cortou, desde };
}

export const EXEMPLOS = ["Qual o valor que paguei na mussarela na última compra?", "Quanto paguei de energia esse mês?", "Quais insumos estão abaixo do mínimo?", "Quanto vendi esta semana?", "Qual foi o maior prejuízo do mês?"];
