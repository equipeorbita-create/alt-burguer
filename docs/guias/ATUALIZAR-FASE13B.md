# Fase 13B: Gravar sem internet (fila de envio)

## O que faz
Sem internet, **três ações** continuam funcionando e ficam guardadas **neste aparelho** até a conexão voltar:
1. **Saída/baixa de estoque** (Estoque > Baixa).
2. **Marcar itens de rotina/checklist** (itens sem foto).
3. **Relatar prejuízo** (ou "hoje não houve prejuízo"), sem foto.

Aparece um botão laranja **"N pendentes de envio"**. Toque nele para ver a lista, **Enviar agora**, **Tentar de novo** ou **Descartar**. Quando a internet volta, tudo é enviado **sozinho**, na ordem em que foi feito.
- O texto da saída de estoque e do prejuízo recebe **"[feito offline em dd/mm hh:mm]"**, para os sócios saberem a hora real (o servidor registra a hora do envio).
- Se na hora do envio **não houver estoque suficiente** (ou o estoque mudou), o item vira **"Falhou"** com o motivo, e a pessoa decide: tentar de novo ou descartar.
- **Continua só online:** bater ponto (tablet e celular), fechar caixa, compras, financeiro, fotos, assistente e demais telas.

## Como atualizar
1. Adicione: `js/core/fila.js` e `js/core/fila-dados.js`. Substitua: `sw.js`, `js/core/offline.js`, `js/app.js`, `js/modules/estoque.js`, `js/modules/rotinas.js`.
2. Não mexa em `firebase-config.js` nem `drive-config.js`. **Sem mudança em `firestore.rules` e no Apps Script.**
3. Envie ao GitHub, abra com internet e atualize (Ctrl + F5). Abra uma vez para o aparelho guardar a versão nova.

## Como testar (no computador: F12 > Rede > Offline)
- [ ] Em Estoque > Baixa, registre uma saída offline: aparece "guardada neste aparelho" e o botão laranja mostra 1 pendente.
- [ ] Volte a internet: some sozinho e o estoque cai de verdade; a movimentação aparece com "[feito offline em ...]".
- [ ] Marque um item de rotina offline e volte a conexão: aparece marcado para os sócios.
- [ ] Relate um prejuízo offline: chega para os sócios depois.
- [ ] Faça uma saída maior que o estoque offline: ao voltar, aparece **Falhou** em "Pendentes" com o motivo.
- [ ] Tente bater ponto ou salvar uma compra offline: continua bloqueado.

## Limitações (importante)
- A fila fica no **navegador deste aparelho**. Se a pessoa **limpar os dados do navegador** antes de enviar, perde o que estava pendente. Se **entrar com outro usuário**, os itens do primeiro continuam guardados e só saem quando ele voltar.
- **O estoque mostrado offline pode estar desatualizado**: duas pessoas podem dar baixa do mesmo item; quem enviar por último pode receber "Falhou".
- Mesmo se o celular disser "online" com sinal muito fraco, a ação tenta gravar normalmente e pode demorar ou dar erro: nesse caso, repita.
- Itens de rotina que exigem **foto** não podem ser marcados offline.
- Só testei com node a lógica da fila (ordem, parar quando cai a rede, marcar falha, não reenviar). **O funcionamento real no navegador e no Firebase não foi testado.**

## Fim do plano
Com a 13B, o plano de fases termina. Sugestão: use um tempo testando tudo em conjunto e me mande os problemas, que eu corrijo em fases pequenas.
