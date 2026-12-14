# ALT BURGUER · Fase 9A: Caixa, Contas a pagar e Cartão da empresa

## O que entra
**Menu Caixa** (sócios e gerente)
- **Fechamento do dia:** informa o fundo de caixa, as vendas por forma (dinheiro, PIX, débito, crédito, vale, iFood, 99Food), as sangrias e as despesas em dinheiro, e conta a gaveta. O sistema mostra o **dinheiro esperado e a diferença**; se houver diferença, a observação é obrigatória. O gerente vê só o total vendido e o caixa; os sócios veem também taxas e líquido.
- **Histórico** dos fechamentos. Só **sócios** reabrem um dia (com motivo) e corrigem.
- **A receber** (sócios): o que cai depois (crédito, apps), já com a taxa descontada. Botão "Recebi" ou "Marcar vencidos como recebidos". Só entra no caixa quando baixado.
- **Fluxo de caixa** (sócios): saldo de hoje, projeção dos próximos 30 dias (recebimentos, contas e faturas) e faturamento por mês (bruto, taxas e líquido).
- **Taxas e prazos** (sócios): para cada forma, a taxa (%) e em quantos dias cai; cria formas novas (ex.: iFood online e iFood na entrega). **Começa zerado: preencha com os números dos seus contratos.**

**Menu Contas** (sócios)
- **A pagar:** contas com vencimento, fornecedor, categoria e boleto (link ou foto). **Repetir todo mês** ou **parcelar** (divide sem perder centavos). Alertas de vencida, vence hoje e vence em até 3 dias. "Pagar" escolhe quem pagou (caixa, cartão ou sócio), a forma e a data, e **lança a despesa sozinho**.
- **Cartão da empresa:** cadastre o **dia de fechamento e de vencimento** (e outros cartões depois). Mostra as faturas por mês com as compras. **Só sai do caixa quando você clica em "Pagar fatura"**, e só depois do fechamento.
- **Gastos por pagamento:** quanto foi gasto por mês em cada forma (cartão, dinheiro, PIX, boleto, do bolso de cada sócio), com os últimos 6 meses e CSV.

## Como atualizar
1. Substitua `js/app.js`, `js/core/financas.js` e `firestore.rules`. Adicione `js/core/caixa.js`, `js/core/caixa-dados.js`, `js/modules/caixa.js` e `js/modules/contas.js`.
2. **Não substitua** `js/firebase-config.js` nem `js/drive-config.js`.
3. **Publique o novo `firestore.rules`** (Firestore > Regras > Publicar), envie ao GitHub e atualize com Ctrl + F5.

## ⚠️ Ainda falta (Fase 9B, a próxima)
- No **Financeiro**, a opção "Quem pagou: Cartão da empresa" e a forma de pagamento nos lançamentos. **Por enquanto, compras no cartão entram pela aba Contas** (Pagar > Quem pagou > cartão).
- O **saldo do Financeiro, do Societário e do Início ainda não soma as entradas dos fechamentos.** Só o Fluxo de caixa (menu Caixa) soma. Isso é esperado até a 9B: não pague reembolsos com base no saldo do Financeiro enquanto testa.
- Horário de entrada e saída na ficha do funcionário.

## Primeiro uso
1. **Caixa > Taxas e prazos:** preencha taxas e prazos. 2. **Contas > Cartão da empresa:** cadastre o cartão. 3. Faça o primeiro **fechamento**.

## Checklist de testes
- [ ] Gerente fecha o dia: vê só total vendido e diferença; sócio vê taxas e líquido.
- [ ] Forma com prazo (ex.: crédito 30 dias) gera um item em **A receber**; "Recebi" o baixa.
- [ ] Fechar duas vezes o mesmo dia: o sistema não deixa. Sócio reabre (com motivo) e refaz.
- [ ] Conta repetida por 3 meses e conta parcelada em 3 (100,00 vira 33,34 + 33,33 + 33,33).
- [ ] Pagar conta com o cartão: aparece na fatura e **não** tira do caixa. "Pagar fatura" só habilita após o dia de fechamento e tira do caixa.
- [ ] Fluxo de caixa mostra recebimentos, contas e fatura nas datas certas.
- [ ] Funcionário e gerente não abrem Contas nem as abas de sócio do Caixa.
