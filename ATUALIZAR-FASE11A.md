# Fase 11A: IA lê a nota fiscal (foto ou PDF)

## Como funciona
Estoque > **Compra rápida** (só sócios) > **Ler nota com IA (foto ou PDF)**. Tire a foto da nota (ou escolha o PDF). A IA (Google Gemini, plano gratuito) devolve fornecedor, data, total e os itens. O sistema **preenche a compra do mesmo jeito que o XML**: casa os itens com os insumos (código de barras, código do fornecedor ou nome parecido), calcula as embalagens (kg, L) e mostra tudo para você **conferir**. **Nada é salvo até você clicar em "Salvar compra".**
- A tela marca "lida por IA: confira cada valor" e avisa se a soma dos itens não bate com o total da nota.
- Avisa se a nota parece já ter sido lançada (mesmo número e CNPJ).
- Tudo que já existia (XML, conferência de recebimento, custo, Financeiro) continua igual.

## Como atualizar
1. Substitua: `js/modules/estoque.js` e `apps-script/Code.gs`. Adicione: `js/core/ia.js` e `js/core/nota-ia.js`.
2. Não mexa em `firebase-config.js` nem `drive-config.js`. **Não há mudança em `firestore.rules`.**
3. **Chave grátis do Gemini:** abra `aistudio.google.com/apikey` (com sua conta Google) > **Criar chave de API** > copie.
4. **Apps Script:** abra o script > cole o novo `Code.gs` mantendo suas duas chaves no topo (`API_KEY` e `PROJECT_ID`) > no menu da esquerda, **Configurações do projeto (engrenagem) > Propriedades do script > Adicionar propriedade**: nome `GEMINI_KEY`, valor = a chave copiada > Salvar.
5. Rode a função `autorizar` uma vez (o script agora também acessa a IA) e aceite as permissões. **Implantar > Gerenciar implantações > Editar > Nova versão > Implantar.**
6. Envie ao GitHub e atualize (Ctrl + F5).

## Checklist
- [ ] Foto de uma nota ou cupom: os itens aparecem na Compra rápida; valores e quantidades conferem com o papel.
- [ ] PDF de nota: funciona do mesmo jeito.
- [ ] Item não reconhecido fica com "escolha o insumo".
- [ ] Corrija o que estiver errado e salve: o estoque sobe e a conferência de recebimento é criada.
- [ ] Como gerente ou funcionário: o botão não aparece (só sócios).

## Limitações e cuidados
- **A IA pode errar** (número borrado, linha cortada): por isso sempre há conferência e o aviso de soma. Foto reta, bem iluminada e sem sombra ajuda muito.
- **Privacidade:** a imagem da nota é enviada ao Google (Gemini). No plano gratuito o Google pode usar o conteúdo para melhorar seus produtos; não fotografe nada além da nota. Se isso for problema, use o XML ou uma chave de plano pago.
- **Limite grátis:** existe um número de leituras por minuto e por dia; se estourar, o sistema avisa para tentar depois.
- Se o Google renomear o modelo e a leitura parar, troque `MODELO_IA` no topo do `Code.gs` (hoje `gemini-2.5-flash`) e reimplante.
- Só testei a lógica de transformação da resposta com node (passou). **A chamada real ao Gemini e a câmera não foram testadas.**

## Próxima: Fase 11B
Assistente de IA para os sócios ("quanto paguei na mussarela na última compra?", "quanto gastei de energia este mês?").
