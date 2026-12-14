# Fase 16: Redesign visual (novo menu, barra superior, busca e componentes)

Só muda a aparência e a navegação. Dados, regras e funções continuam iguais.

## O que muda
- **Computador**: menu lateral com grupos (Operação, Gestão, Sistema) e botão **‹** para recolher; barra superior com o caminho da página e **busca** (Ctrl+K ou tecla `/`) para ir a qualquer página ou ação (ex.: "compra rápida", "escala").
- **Celular**: barra superior com o nome da página, busca e avatar; barra inferior com os 5 módulos mais usados + **Mais** (abre todos, agrupados).
- Abas em uma faixa que rola de lado (não ocupam mais várias linhas); cartões de números em 2 colunas no celular; tabelas viram cartões; janelas viram folha na parte de baixo.
- Visual mais limpo (bordas finas, sombras suaves). Mesmas cores e fontes da marca.
- Início: atalhos com ícone.

## Como atualizar
1. Substitua: `css/app.css`, `app.html`, `js/app.js`, `js/modules/inicio.js`, `sw.js`. Adicione: `js/core/icones.js`.
2. Não mexa em `firebase-config.js` nem `drive-config.js`. **Sem mudança** em `firestore.rules` nem no Apps Script.
3. Envie ao GitHub e atualize com **Ctrl + F5** (no celular, feche e abra o app; o sistema pega a versão nova sozinho).

## Checklist
- [ ] Menu lateral: recolher e expandir (ele lembra a escolha).
- [ ] Ctrl+K: digite "caixa" e Enter leva ao Caixa.
- [ ] Celular: barra de baixo, **Mais** abre o menu e fecha ao escolher uma página.
- [ ] Estoque > Novo insumo no celular: Salvar e Cancelar ficam visíveis embaixo.
- [ ] Tablet de ponto e login continuam funcionando.

## Limites
Testei num navegador de verdade, mas com Firebase simulado e dados fictícios: **não foi testado com seus dados reais, no iPhone/Safari nem no tablet**. Se algo ficar estranho, mande um print e corrijo em fase pequena.
As telas internas ganharam o visual novo, mas o conteúdo de dentro (ordem dos filtros etc.) é o mesmo.
Evidências (prints antes e depois, relatório): `docs/ux-ui-review/` (arquivo separado, não precisa ir ao GitHub).
