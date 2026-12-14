# Redesign UX/UI do ALT BURGUER (Fase 16)

Escopo: só interface (HTML, CSS e a parte visual do JS). Nenhuma regra de negócio, banco, autenticação, Apps Script ou `firestore.rules` foi alterada.

## 1. Diagnóstico (antes)
- **Estrutura**: HTML + Tailwind (CDN) + JS em módulos; 17 módulos (Início, Rotinas, Portal, Tarefas, Estoque, Cardápio, Equipe, Caixa, Contas, Financeiro, Societário, Fornecedores, Patrimônio, Relatórios, Assistente IA, Backup, Usuários), mais login e tela do tablet de ponto. Todo o visual vinha de um único `css/app.css` e das classes `.card`, `.btn`, `.btn-alt`, `.input`, `.tag`, tabelas e `dialog`.
- **Problemas encontrados**
  1. Estilo "brutalista" (bordas de 2 px + sombra dura) em todo elemento: pesado, com pouca hierarquia (tudo gritava igual).
  2. Menu lateral com 17 itens soltos, sem grupos, sem recolher; no notebook exigia rolagem sem aviso.
  3. Sem barra superior no computador: sem contexto de onde você está, sem busca.
  4. Abas viravam 2 a 3 linhas de botões no celular (Estoque ocupava meio ecrã só com abas).
  5. Cartões de números empilhados, um por linha, no celular (muita rolagem).
  6. Títulos de seção em Anton maiúsculo em todo lugar; botões em Anton maiúsculo.
  7. Carregamento só com o texto "Carregando…"; foco do teclado não era movido ao trocar de página; menu fechado no celular ainda recebia foco do teclado.
  8. Campos de busca/filtro sem nome para leitor de tela (28 casos).
  9. Tabela larga estourava o cartão em tablet (768 px).
  10. Em janelas do celular, o último campo aparecia por baixo do rodapé "Salvar/Cancelar".

## 2. Identidade visual (evolução, não troca)
Mantidas: Charcoal `#272928`, Off White `#F4F1E6`, Security Orange `#EA681D`, Anton e Archivo.
- **Anton** agora só em: logotipo, título da página e números grandes. **Archivo** em todo o resto (títulos de cartão, botões, tabelas).
- Superfícies brancas quentes sobre o off white; bordas de 1 px; raio 10/14/18 px; sombras suaves em 3 níveis.
- Laranja reservado para: ação principal, item ativo do menu, indicador de aba. Texto sobre laranja usa `#1B1D1C` (contraste 5,1:1).
- Cores de estado (sucesso, alerta, erro, informação) em fundo suave + texto escuro, todas com contraste ≥ 4,5:1.
- Tokens em `:root` de `css/app.css` (cores, raios, sombras, medidas). Escala de espaçamento continua a do Tailwind (múltiplos de 4 px).

## 3. Design system (em `css/app.css`)
Camadas: tokens, base, estrutura (menu, barra, página), componentes, celular, impressão.
Componentes: cartão (`.card`, `a.card` com hover), botões (`.btn` principal, `.btn-alt` secundário, `.btn-danger` perigo, `.btn-ghost` discreto), campos (`.input`, validação visual `:user-invalid`, foco com anel), `.tag` (`ok`, `bad`, `warn`, `info`), abas (`#abas`), tabelas (cabeçalho, números tabulares, hover, versão em cartões no celular), janelas (centrais no computador, folha inferior no celular), toast, esqueleto de carregamento (`.skel`), estado vazio (`.vazio`), busca (`#busca`).
Nenhuma dependência nova.

## 4. Navegação e estrutura
- **Computador**: menu lateral com grupos (Operação, Gestão, Sistema), marcador laranja no item ativo, ícones consistentes, **recolhível** (lembra a escolha; abre recolhido em telas < 1100 px), área do usuário com botão Sair. **Barra superior** com caminho (ex.: ALT BURGUER / Gestão / Contas) e **busca de páginas e ações** (Ctrl+K ou `/`).
- **Celular**: barra superior compacta (logo, nome da página, busca, avatar), **barra inferior** com os 5 módulos mais usados de cada perfil + "Mais" que abre a gaveta com todos os módulos agrupados. O título grande some no celular (fica só o da barra; continua para leitores de tela).
- **Busca** (real, sem dados fictícios): lista as páginas que o perfil pode abrir e as ações com aba direta (Compra rápida, Baixa de estoque, Lista de compras, Escala etc.). Setas, Enter e Esc funcionam.
- Cada página tem uma linha de descrição curta sob o título.
- Notificações e perfil dropdown **não** foram criados: o sistema não tem esses recursos hoje (regra "sem funcionalidades fictícias").

## 5. Responsividade
Testado em 320, 360, 375, 390, 414, 768, 1024, 1280 e 1440 px (todas as telas): **sem rolagem horizontal da página**. Abas rolam de lado dentro da própria faixa; tabela larga em tablet rola dentro do cartão; no celular tabelas viram cartões com o nome de cada coluna; cartões de números ficam em 2 colunas; janelas viram folha inferior com Salvar/Cancelar sempre visíveis.

## 6. Acessibilidade (referência WCAG 2.2 AA)
Verificado por script em todas as telas, desktop e celular: **0** textos abaixo do contraste mínimo, **0** botões/links sem nome, **0** campos sem rótulo (os filtros sem rótulo visível ganham `aria-label` automático), 1 `h1` por página, marcos `header/nav/main/aside`, link "Ir para o conteúdo", foco visível, foco levado ao título ao trocar de página, menu fechado do celular não recebe foco, gaveta fecha com Esc, `prefers-reduced-motion` respeitado. Única exceção listada: link de texto em linha de 20 px de altura (permitido pela regra 2.5.8 para links dentro de texto).

## 7. Arquivos alterados
`css/app.css` (reescrito), `app.html`, `js/app.js`, `js/core/icones.js` (novo), `js/modules/inicio.js` (atalhos com ícone e saudação mais enxuta), `sw.js` (versão `alt-16-1` e novo arquivo no cache).
Não alterados: demais módulos, `index.html` (login herda o novo visual), `ponto.html` (tablet), regras, Apps Script.

## 8. Como foi testado (e o que não foi)
- Executado num navegador real (Chromium via Playwright) com **Firebase, Tailwind e fontes simulados** (a internet do ambiente de teste bloqueia esses serviços). Os dados dos prints são **fictícios**, só do ambiente de teste (`harness/`), e não fazem parte do app.
- Rodado: 34 prints antes + 34 depois (17 telas × desktop/celular), estados (gaveta, busca, menu recolhido, janela, login), perfis funcionário e gerente, 74 cliques em abas e 12 janelas sem erro de console, navegação pelo menu, auditoria de rolagem e de acessibilidade.
- **Não testado**: com o Firebase real, telas com muitos dados reais, Safari/iPhone, tablet físico (câmera), modo offline com a nova barra, leitor de tela real (NVDA/VoiceOver). O Tailwind do app publicado é o CDN v3; os prints usaram o v4 compilado localmente, então pequenas diferenças de espaçamento podem aparecer.
- Os prints usam a fonte Anton/Archivo instalada no ambiente de teste.

## 9. Pendências e observações
- Botões de excluir seguem com o estilo secundário; a classe `.btn-danger` já existe e pode ser aplicada módulo a módulo numa próxima fase.
- Telas internas (Estoque, Cardápio etc.) herdaram o novo visual pelo CSS; reorganizar o conteúdo interno de cada uma (por exemplo filtros em barra única) fica como melhoria futura.
- Paginação/ordenação em tabelas não foram adicionadas (mudaria comportamento; as listas atuais são curtas).
- Problema anterior mantido (não corrigido de propósito): a falta de ponto some se um sócio incluir o registro depois.
