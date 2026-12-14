# Fase 15: Lista de compras, alerta de CMV, resumo do dia e escala/frequência

## 1) Lista de compras automática (sócios)
- **Estoque > Lista de compras**: mostra os insumos **abaixo do mínimo**, agrupados por **fornecedor** (o da última compra do item). Já sugere a quantidade de embalagens para chegar a 2× o mínimo (você escolhe 1×, 1,5×, 2× ou 3×).
- Ajuste a quantidade, desmarque o que não quer e toque em **Enviar pedido por WhatsApp** (abre a conversa com o telefone do fornecedor, se estiver em Fornecedores com o **mesmo nome do local**) ou **Copiar texto**. O pedido não leva preços.
- No Início, o bloco **"Itens a repor"** mostra quantos faltam.

## 2) Alerta de CMV
- **Depois de salvar uma compra**, o sistema recalcula os pratos com os novos preços e avisa na hora **quais passaram da meta de CMV** (com o preço sugerido).
- No Início, o bloco **"CMV: pratos acima da meta"** lista os pratos que estão acima hoje.

## 3) Resumo do dia
- No Início, bloco **Resumo do dia** (sócios e gerente; o gerente vê **sem valores em dinheiro**): caixa (vendas e diferença), prejuízos, rotinas concluídas e pendentes, equipe (presentes, faltas, atrasos, horas extras), tarefas atrasadas e, para sócios, compras e contas vencidas.
- Botões **Hoje / Ontem**, **Enviar pelo WhatsApp** e **Copiar texto** (formatado para colar numa mensagem).

## 4) Escala, folgas e frequência
- **Equipe > Escala**: grade da semana com o horário de cada pessoa (vem da **ficha**: dias e horário de entrada/saída). Sócios lançam **folga, atestado, férias ou dia extra** (botão **+ Folga / dia extra**) e podem remover (×).
- **Equipe > Frequência**: por mês, dias previstos, presentes, **faltas, atrasos e horas extras**, com a lista das ocorrências. Tolerância: 10 min de atraso, 15 min para hora extra. Usa os horários já ajustados pelos sócios.
- No Início, bloco **Ponto de hoje**: quem **ainda não chegou**, quem **faltou**, quem **atrasou**.
- Preencha na ficha de cada funcionário **dias de trabalho e horários**, senão aparece "sem escala".

## Como atualizar
1. Adicione: `js/core/compras-sugeridas.js`, `js/core/escala.js`, `js/core/resumo-dia.js`. Substitua: `js/modules/estoque.js`, `js/modules/equipe.js`, `js/modules/inicio.js`, `js/core/inicio-config.js`, `sw.js`, `firestore.rules`.
2. Não mexa em `firebase-config.js` nem `drive-config.js`. **Publique o novo `firestore.rules`** (coleção `folgas`). Sem mudança no Apps Script.
3. Envie ao GitHub e atualize (Ctrl + F5). Os novos blocos e atalhos entram no padrão de quem **ainda não personalizou** a tela inicial; quem já personalizou pode ligá-los em **Personalizar**.

## Checklist
- [ ] Estoque > Lista de compras mostra os itens abaixo do mínimo; o WhatsApp abre com o pedido.
- [ ] Salve uma compra com preço bem maior em um insumo de prato: aparece o aviso de CMV.
- [ ] Equipe > Escala: lance uma folga para alguém, ela aparece na grade e o × remove.
- [ ] Equipe > Frequência: confira faltas/atrasos de um mês com seus registros.
- [ ] Início: Resumo do dia, Ponto de hoje e Itens a repor aparecem (ligue em Personalizar se não aparecerem).
- [ ] Como gerente: o resumo não mostra valores em dinheiro.

## Limitações
- Só testei com node a lógica (lista de compras, CMV, escala, atrasos, extras, resumo): **tudo passou**. As telas, as regras e os envios **não foram testados**.
- **Fornecedor da lista de compras** vem do campo "local" da última compra; para o telefone aparecer, o nome em Fornecedores precisa ser igual ao local da compra.
- **Falta** = dia previsto na escala, sem registro de ponto e sem folga lançada. Se alguém esquece de bater e o sócio inclui o registro depois, a falta some.
- Turnos que passam da meia-noite são tratados, mas conferem melhor se a ficha tiver o horário certo.
- O WhatsApp só abre a conversa com o texto pronto; você toca em enviar. Nada é enviado sozinho.
- O alerta de CMV depende de preço de venda e ficha técnica cadastrados (pratos sem preço ou com insumo sem custo ficam de fora).
