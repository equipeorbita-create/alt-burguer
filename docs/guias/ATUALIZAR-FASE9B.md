# Fase 9B: Financeiro com cartão, entradas do fechamento no saldo e horário na ficha

## O que mudou
- **Financeiro > Novo lançamento (despesa):** "Quem pagou" agora tem **Cartão da empresa** (um por cartão cadastrado), além de Caixa e sócios. Quando é Caixa, aparece a **Forma de pagamento** (dinheiro, PIX, débito, boleto, transferência, outra). Compra no cartão não tira do caixa.
- **O saldo agora soma as entradas dos fechamentos** (e dos recebimentos baixados) no **Financeiro, Societário, Início e Relatórios**, e o saldo bate com o Fluxo de caixa do menu Caixa. Essas entradas aparecem na lista de lançamentos como "Fechamento do dia" e **não podem ser editadas nem apagadas** (para corrigir, reabra o dia em Caixa > Histórico).
- Pagamentos de fatura aparecem como "Pagamento de fatura do cartão" e também não são editáveis.
- **Equipe > Funcionários (ficha):** novos campos **horário de entrada e de saída** e **dias de trabalho**, mostrados na tabela. (O ponto vai usar isso nas próximas fases.)
- O Relatório financeiro passa a mostrar as **entradas por canal** (dinheiro, PIX, iFood, 99Food...) vindas do fechamento.

## Como atualizar
Substitua: `js/core/caixa.js`, `js/modules/financeiro.js`, `societario.js`, `relatorios.js`, `inicio.js`, `equipe.js`. Não substitua `firebase-config.js` nem `drive-config.js`. **Não há regras novas.** Envie ao GitHub e atualize com Ctrl + F5.

## Checklist
- [ ] Lançar despesa com **Cartão da empresa**: aparece na fatura (Contas > Cartão) e o caixa **não** muda.
- [ ] Lançar despesa pelo Caixa com PIX: caixa diminui; aparece em Contas > Gastos por pagamento.
- [ ] Fechar um dia com dinheiro e PIX: o **saldo do Financeiro e do Início sobe** (líquido).
- [ ] Forma com prazo (crédito): só soma no saldo depois de "Recebi" em Caixa > A receber.
- [ ] Ficha do funcionário: salvar horário e dias; a tabela mostra. Preencher só a entrada dá aviso.
