// Dados FICTÍCIOS apenas para os prints de teste de layout.
export function seed(S, T, hoje) {
  const put = (c, id, d) => { if (!S.has(c)) S.set(c, new Map()); S.get(c).set(id, d); };
  const ts = (dias = 0, h = 12) => { const d = new Date(); d.setDate(d.getDate() + dias); d.setHours(h, 0, 0, 0); return T.fromDate(d); };
  const iso = (dias = 0) => { const d = new Date(); d.setDate(d.getDate() + dias); return d.toLocaleDateString("en-CA"); };
  put("usuarios", "u_davi", { nome: "Davi (teste)", email: "davi@teste", papel: "admin", ativo: true });
  put("usuarios", "u_eli", { nome: "Eliabe (teste)", email: "eli@teste", papel: "admin", ativo: true });
  put("usuarios", "u_ger", { nome: "Marta Gerente (teste)", email: "m@teste", papel: "gerente", ativo: true });
  put("usuarios", "u_func", { nome: "João Chapeiro (teste)", email: "j@teste", papel: "funcionario", ativo: true });
  put("usuarios", "u_tab", { nome: "Tablet (teste)", email: "t@teste", papel: "quiosque", ativo: true });
  put("config", "assistente", { gerente: true });
  const ins = [["Pão brioche", "un", 120, 60, 1.2], ["Carne blend 160g", "un", 18, 40, 4.8], ["Queijo cheddar fatiado", "kg", 3.2, 4, 42], ["Bacon fatiado", "kg", 1.1, 3, 38], ["Alface americana", "un", 6, 5, 3.5], ["Molho da casa", "l", 2.5, 2, 18], ["Batata congelada", "kg", 14, 10, 12.5]];
  ins.forEach(([nome, unidade, qtd, min, custo], i) => put("insumos", "i" + i, { nome, unidade, estoqueMinimo: min, estoqueAtual: qtd, custoUnitario: custo, categoria: i < 2 ? "Proteínas e pães" : "Insumos", ativo: true, qr: "ALT-00" + i, criadoEm: ts(-30) }));
  put("receitas", "r1", { nome: "ALT Smash Duplo", categoria: "Hambúrguer", precoVenda: 32, metaCMV: 32, ativo: true, rendimento: 1, unidade: "un", itens: [], criadoEm: ts(-20) });
  put("receitas", "r2", { nome: "Bacon Burguer", categoria: "Hambúrguer", precoVenda: 29, metaCMV: 32, ativo: true, rendimento: 1, unidade: "un", itens: [], criadoEm: ts(-20) });
  put("fornecedores", "f1", { nome: "Frigorífico Cariri", categoria: "Carnes", telefone: "88999990000", obs: "" , criadoEm: ts(-60) });
  put("fornecedores", "f2", { nome: "Padaria Central", categoria: "Pães", telefone: "88999991111", obs: "", criadoEm: ts(-60) });
  put("tarefas", "t1", { titulo: "Renovar alvará", descricao: "Levar documentos", status: "a_fazer", resp: ["u_davi"], prazo: iso(3), criadoEm: ts(-5), checklist: [] });
  put("tarefas", "t2", { titulo: "Trocar óleo da fritadeira", status: "andamento", resp: ["u_eli", "u_ger"], prazo: iso(-1), criadoEm: ts(-4), checklist: [{ t: "Desligar", feito: true }, { t: "Descartar", feito: false }] });
  put("tarefas", "t3", { titulo: "Treinar equipe no caixa", status: "concluido", resp: ["u_ger"], prazo: iso(-2), criadoEm: ts(-9), checklist: [] });
  put("comunicados", "c1", { titulo: "Reunião sexta-feira", texto: "Reunião de equipe às 15h.", ativo: true, cientes: [], criadoEm: ts(-1), paraTodos: true, papeis: ["admin", "gerente", "funcionario"] });
  put("contas", "k1", { descricao: "Aluguel", valor: 2800, vencimento: iso(2), categoria: "Fixas", pago: false, fornecedor: "Imobiliária", criadoEm: ts(-10) });
  put("contas", "k2", { descricao: "Energia", valor: 940.5, vencimento: iso(-3), categoria: "Fixas", pago: false, fornecedor: "Enel", criadoEm: ts(-10) });
  put("contas", "k3", { descricao: "Gás", valor: 320, vencimento: iso(-8), categoria: "Fixas", pago: true, pagoEm: iso(-8), fornecedor: "Gás Cariri", criadoEm: ts(-12) });
  put("rotinas", "ro1", { nome: "Abertura da cozinha", tipo: "diaria", ativo: true, papel: "funcionario", itens: [{ t: "Ligar chapa" }, { t: "Conferir geladeira" }], criadoEm: ts(-40) });
  put("lancamentos", "l1", { tipo: "entrada", data: iso(-1), valor: 1840, descricao: "Vendas do dia", canal: "Balcão", forma: "PIX", categoria: "Vendas", criadoEm: ts(-1) });
  put("lancamentos", "l2", { tipo: "saida", data: iso(-1), valor: 620, descricao: "Compra de carnes", canal: "", forma: "PIX", categoria: "Insumos", criadoEm: ts(-1) });
}
