# ALT BURGUER · Fase 5 (incremento): código de barras GTIN/EAN

## O que entra
- **Reconhecimento de código de barras brasileiro (GTIN/EAN-13)**, além do QR do sistema. O leitor agora entende EAN-13, EAN-8, UPC-A, **ITF-14 (caixa fechada)**, Code 128 e Code 39.
- **Leitura mais confiável:** se a câmera "ler errado" um código numérico (dígito verificador não confere), ele é ignorado e a leitura continua. No Android o leitor usa o detector nativo do aparelho, que costuma ser mais rápido. Há também um campo **"Ou digite o código"** para etiquetas amassadas ou sem foco.
- **Vários códigos por insumo** (até 5): por exemplo o código da unidade e o da caixa. O sistema trata UPC-A, EAN-13 e o código de caixa (DUN-14) como equivalentes e reconhece o produto em qualquer um deles. Não deixa o mesmo código em dois insumos.
- **Preenchimento automático na primeira leitura:** ao ler um código ainda não cadastrado, um **sócio** pode cadastrá-lo na hora. O sistema consulta a **Open Food Facts** (base aberta e gratuita de produtos) e preenche **nome e quantidade da embalagem**. O sócio confere e salva. Dali em diante, o código fica **na sua própria base** e o produto é reconhecido na hora, em Baixa, Contagem e Compra rápida.
- **Importar planilha (CSV)** para carregar de uma vez os produtos que vocês usam, com o código de barras de cada um. Há uma **planilha modelo** para baixar.
- **Dígito verificador:** ao digitar um código errado, o sistema avisa antes de salvar.
- Para **gerente e funcionário**: ao ler um código não cadastrado, aparece "Peça a um sócio para cadastrá-lo" (eles não cadastram nem veem preços).

## Importante: sobre a "base de dados" de produtos
Não existe uma base brasileira de códigos de barras que seja **gratuita, completa e liberada para o navegador**. A oficial (GS1 Brasil) é paga, e as bases brasileiras de catálogo costumam exigir cadastro, chave de acesso e um servidor. Por isso o sistema usa a Open Food Facts como ajuda:
- Cobre bem produtos de supermercado conhecidos, mas **não tem tudo** (marcas locais, atacado, granel).
- Quando **não encontra**, avisa e você preenche à mão; **o código fica salvo** e vale nas próximas leituras.
- O resultado vem de uma base colaborativa: **sempre confira o nome e a quantidade** antes de salvar.

Dica para ganhar tempo: monte uma planilha com os produtos que vocês compram (nome, unidade, quantidade da embalagem, preço e código de barras) e use **Importar planilha**. Se quiser, me mande a lista que eu ajudo a organizar.

## Como atualizar
1. Na pasta `alt-burguer`, **substitua**: `js/modules/estoque.js`, `js/core/scanner.js` e `firestore.rules`.
2. **Adicione**: `js/core/gtin.js` e `js/core/importar.js`.
3. **Não substitua o `js/firebase-config.js`.**
4. **Publique o novo `firestore.rules`** no console do Firebase (a regra de insumos passou a aceitar a lista de códigos).
5. Envie ao GitHub e atualize com Ctrl + F5 (no celular, feche e abra a aba).

## Checklist de testes (pegue embalagens reais de produtos brasileiros)
- [ ] **Estoque > Insumos > Novo insumo > "Ler pela câmera"** num produto com código 789...: o código é preenchido e o sistema tenta preencher nome e quantidade. Confirme e salve.
- [ ] Produto que a base aberta não conhece: aparece o aviso, você preenche à mão e o código fica salvo.
- [ ] **Baixa > Ler QR / código de barras** no mesmo produto: ele é escolhido sozinho.
- [ ] Ler um código **não cadastrado** como sócio: o sistema oferece cadastrar na hora. Como gerente ou funcionário: aparece o aviso para pedir a um sócio.
- [ ] Tentar cadastrar o mesmo código em dois insumos: o sistema bloqueia e diz a qual produto ele pertence.
- [ ] Digitar um código com um número errado: aparece o aviso do dígito verificador.
- [ ] Ler o código de **caixa fechada (ITF-14)** de um produto já cadastrado pelo código da unidade: ele é reconhecido (se a embalagem tiver os dois).
- [ ] **Importar planilha:** baixe o modelo, preencha 3 ou 4 linhas, importe. Teste também uma linha com unidade errada e um código repetido: elas aparecem como "linhas com problema" e as demais entram.
- [ ] Código impresso ruim ou amassado: use o campo "Ou digite o código".

## Dicas para a câmera
- Boa iluminação, sem reflexo na embalagem, a uns 15 a 25 cm, e o código inteiro dentro da faixa.
- No iPhone a leitura de código de barras é um pouco mais lenta que no Android; é normal. O campo para digitar resolve quando falhar.
- Se o navegador negou a câmera, libere a permissão do site nas configurações do navegador.
