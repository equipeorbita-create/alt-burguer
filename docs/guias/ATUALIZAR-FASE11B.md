# Fase 11B: Assistente de IA

## Como funciona
Novo item no menu: **Assistente IA**. Pergunte em português, por exemplo: "Qual o valor que paguei na mussarela na última compra?", "Quanto paguei de energia esse mês?", "Quanto vendi esta semana?", "Quais insumos estão abaixo do mínimo?".
- O sistema junta, em texto, os dados dos **últimos 18 meses** (compras por item, lançamentos do Financeiro, fechamentos do caixa, contas a pagar, insumos com estoque e custo, prejuízos) e a IA (Gemini, gratuito) responde **só com base neles**, mostrando os registros usados. Se não achar, diz que não achou.
- Ele lembra das 3 últimas perguntas da conversa (pode perguntar "e no mês passado?"). A conversa **não fica salva**.
- Os dados são lidos uma vez e guardados por 10 minutos (economiza o limite gratuito do Firebase). O botão **Atualizar dados** relê tudo.
- **Liberar para gerentes** (botão no fim da página, só sócios): o gerente passa a ver o menu, mas o assistente dele só enxerga **estoque e prejuízos, sem nenhum valor em dinheiro**. O bloqueio vale também no Apps Script.

## Como atualizar
1. Adicione: `js/modules/assistente.js` e `js/core/assistente.js`. Substitua: `js/app.js`, `js/core/ia.js`, `js/core/nota-ia.js` e `apps-script/Code.gs`.
2. Não mexa em `firebase-config.js` nem `drive-config.js`. **Não há mudança em `firestore.rules`.**
3. **Apps Script:** cole o novo `Code.gs` mantendo `API_KEY` e `PROJECT_ID` no topo (a chave `GEMINI_KEY` da Fase 11A continua valendo) > **Implantar > Gerenciar implantações > Editar > Nova versão > Implantar**.
4. Envie ao GitHub e atualize (Ctrl + F5).

## Checklist
- [ ] O menu mostra **Assistente IA** (sócio).
- [ ] "Qual o valor que paguei na [insumo] na última compra?" bate com a tela de preços do insumo.
- [ ] "Quanto paguei de energia esse mês?" bate com o Financeiro (a categoria precisa existir nos lançamentos).
- [ ] Pergunta sobre algo que não existe: responde que não encontrou.
- [ ] Liberar para gerentes: o gerente vê o menu, mas não recebe valores.

## Limitações e cuidados
- **A IA pode errar**, principalmente em somas grandes. Ela mostra os registros usados para você conferir; para decisões importantes confirme nas telas.
- **Privacidade:** a pergunta e os dados consultados vão para o Google (Gemini). No plano gratuito o Google pode usá-los para melhorar os produtos dele. Por isso o **gerente não recebe nenhum valor em dinheiro** e os dados de rosto, senhas e fotos **nunca** entram.
- **Limite do plano gratuito:** tamanho por pergunta e número de perguntas por minuto/dia. Se estourar, o sistema avisa. Se os dados forem muitos, os registros mais antigos são cortados e a tela avisa.
- Cada pergunta nova (após 10 minutos) lê dados do Firebase: perguntar o dia inteiro cabe folgado no plano gratuito, mas não use o botão Atualizar sem necessidade.
- Só testei com node a montagem dos dados (períodos, formatos, corte de tamanho, versão sem valores). **A resposta real do Gemini e as telas não foram testadas.**

## Próxima: Fase 12
Backup automático para o Google Drive.
