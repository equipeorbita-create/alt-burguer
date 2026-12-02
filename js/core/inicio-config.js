// Tela inicial personalizável: catálogo de atalhos e de blocos, padrões por perfil e saneamento da escolha da pessoa. Funções puras.
const T = ["admin", "gerente", "funcionario"], OP = ["admin", "gerente"], AD = ["admin"];

// rota = módulo do menu; aba = aba aberta dentro do módulo (opcional); so = condição extra ("conferente", "ponto", "ia")
export const ATALHOS = {
  assistente: { nome: "Assistente IA", dica: "Pergunte sobre compras, gastos e vendas", rota: "assistente", papeis: OP, so: "ia" },
  avisos:     { nome: "Avisos e manual", dica: "Alertas, notícias e o manual", rota: "portal", papeis: T },
  compra:     { nome: "Compra rápida", dica: "Lançar compra, XML ou foto da nota", rota: "estoque", aba: "compra", papeis: AD },
  baixa:      { nome: "Baixa de estoque", dica: "Registrar saída de insumo", rota: "estoque", aba: "baixa", papeis: T },
  contagem:   { nome: "Contagem de estoque", dica: "Conferir o que há na prateleira", rota: "estoque", aba: "contagem", papeis: OP },
  receb:      { nome: "Conferir recebimento", dica: "Compras que chegaram", rota: "estoque", aba: "receb", papeis: T, so: "conferente" },
  lista:      { nome: "Lista de compras", dica: "O que repor, com pedido por WhatsApp", rota: "estoque", aba: "lista", papeis: AD },
  escala:     { nome: "Escala e frequência", dica: "Folgas, faltas, atrasos e horas extras", rota: "equipe", aba: "escala", papeis: OP },
  estoque:    { nome: "Estoque", dica: "Insumos, lotes e validades", rota: "estoque", papeis: OP },
  caixa:      { nome: "Fechar o caixa", dica: "Fechamento do dia", rota: "caixa", papeis: OP },
  contas:     { nome: "Contas a pagar", dica: "Vencimentos e cartão", rota: "contas", papeis: AD },
  financeiro: { nome: "Financeiro", dica: "Lançamentos e resumo", rota: "financeiro", papeis: AD },
  rotinas:    { nome: "Meu dia", dica: "Checklists de hoje", rota: "rotinas", papeis: T },
  prejuizo:   { nome: "Reportar prejuízo", dica: "Perdas e quebras", rota: "rotinas", aba: "prej", papeis: T },
  ponto:      { nome: "Bater ponto", dica: "Entrada, intervalo e saída", rota: "portal", aba: "ponto", papeis: T, so: "ponto" },
  espelho:    { nome: "Ponto da equipe", dica: "Espelho e ajustes", rota: "equipe", papeis: OP },
  cardapio:   { nome: "Cardápio", dica: "Fichas técnicas e modo cozinha", rota: "cardapio", papeis: T },
  tarefas:    { nome: "Tarefas", dica: "Implantação e melhorias", rota: "tarefas", papeis: T },
  relatorios: { nome: "Relatórios", dica: "Números do negócio", rota: "relatorios", papeis: AD },
  backup:     { nome: "Backup", dica: "Cópia de segurança", rota: "backup", papeis: AD }
};
export const BLOCOS = {
  resumo:      { nome: "Resumo do dia (para copiar e enviar)", papeis: OP },
  pontohoje:   { nome: "Ponto de hoje: quem falta e quem atrasou", papeis: OP },
  estoque:     { nome: "Estoque: abaixo do mínimo e vencendo", papeis: T },
  tarefas:     { nome: "Tarefas: em aberto, andamento e atrasadas", papeis: T },
  prazos:      { nome: "Próximos prazos", papeis: T },
  implantacao: { nome: "Implantação (% concluído)", papeis: OP },
  prejuizos:   { nome: "Prejuízos novos para ver", papeis: OP },
  compras:     { nome: "Lista de compras: itens a repor", papeis: AD },
  cmv:         { nome: "Alerta de CMV: pratos acima da meta", papeis: AD },
  caixa:       { nome: "Saldo em caixa e empréstimos dos sócios", papeis: AD },
  vendas:      { nome: "Vendas do último fechamento", papeis: AD },
  contas:      { nome: "Contas a vencer (7 dias)", papeis: AD },
  reembolsos:  { nome: "Reembolsos em aberto", papeis: AD },
  orcamentos:  { nome: "Fornecedores e orçamentos", papeis: AD },
  patrimonio:  { nome: "Patrimônio", papeis: AD }
};
export const PADRAO = {
  admin:       { atalhos: ["assistente", "compra", "caixa", "contas", "financeiro", "avisos"], blocos: ["resumo", "pontohoje", "caixa", "vendas", "contas", "compras", "cmv", "estoque", "tarefas", "prazos", "implantacao", "reembolsos", "orcamentos", "patrimonio"] },
  gerente:     { atalhos: ["caixa", "baixa", "rotinas", "receb", "ponto", "cardapio"], blocos: ["resumo", "pontohoje", "estoque", "tarefas", "prejuizos", "prazos", "implantacao"] },
  funcionario: { atalhos: ["ponto", "rotinas", "prejuizo", "baixa", "avisos", "cardapio"], blocos: [] }
};

// disponível para esta pessoa? ctx = { papel, conferente, iaLiberada }
export function permitido(item, ctx) {
  if (!item.papeis.includes(ctx.papel)) return false;
  if (item.so === "conferente") return ctx.papel !== "funcionario" || ctx.conferente === true;
  if (item.so === "ponto") return ctx.papel !== "admin";
  if (item.so === "ia") return ctx.papel === "admin" || ctx.iaLiberada === true;
  return true;
}
const idsPermitidos = (cat, ctx) => Object.keys(cat).filter((k) => permitido(cat[k], ctx));

// Junta a escolha salva com o que a pessoa pode ver. Sem escolha salva, usa o padrão do perfil.
export function aplicarConfig(salvo, ctx) {
  const pad = PADRAO[ctx.papel] || PADRAO.funcionario;
  const limpa = (lista, cat, padrao) => { const ok = new Set(idsPermitidos(cat, ctx)); return [...new Set(Array.isArray(lista) ? lista : padrao)].filter((k) => ok.has(k)); };
  return { atalhos: limpa(salvo?.atalhos, ATALHOS, pad.atalhos), blocos: limpa(salvo?.blocos, BLOCOS, pad.blocos) };
}
// lista completa para a tela de personalizar: primeiro os escolhidos (na ordem), depois os demais disponíveis
export function listaParaEditar(escolhidos, cat, ctx) {
  const ok = idsPermitidos(cat, ctx), sel = escolhidos.filter((k) => ok.includes(k));
  return [...sel.map((k) => ({ id: k, on: true })), ...ok.filter((k) => !sel.includes(k)).map((k) => ({ id: k, on: false }))];
}
export function mover(lista, i, d) { const j = i + d; if (j < 0 || j >= lista.length) return lista; const n = [...lista]; [n[i], n[j]] = [n[j], n[i]]; return n; }
export const escolhidosDe = (lista) => lista.filter((x) => x.on).map((x) => x.id);

// abre a aba certa ao chegar de um atalho (o início grava, o módulo lê uma vez)
export function abaInicial(rota, validas, padrao, storage = globalThis.sessionStorage) {
  try { const v = storage?.getItem("alt_aba") || ""; const [r, a] = v.split(":"); if (r === rota) { storage.removeItem("alt_aba"); if (validas.includes(a)) return a; } } catch (e) { /* sem storage */ }
  return padrao;
}
