# ALT BURGUER · Contexto do projeto (para continuar em uma conversa nova)
Cole ou anexe este arquivo no início de uma conversa nova e diga a fase que quer fazer. Isso economiza muito do uso gratuito.

## O que é
Sistema web de gestão interna de uma hamburgueria (NÃO é PDV). Sócios: Davi e Eliabe (50/50, editável). Português do Brasil, R$, fuso America/Fortaleza. Usado no celular, tablet da cozinha e computador.
Stack: HTML + JavaScript puro (módulos ES), Tailwind via CDN, Firebase (Auth + Firestore, plano gratuito), GitHub Pages. Sem servidor próprio (sem Cloud Functions). Fotos: Google Apps Script grava no Drive (`apps-script/Code.gs`, URL em `js/drive-config.js`).
Identidade: Charcoal #272928, Off White #F4F1E6, Security Orange #EA681D. Fontes Anton (títulos) e Archivo (texto).

## Estrutura da pasta
`index.html` (login), `app.html` (painel), `css/app.css`, `firestore.rules`, `apps-script/Code.gs`.
`js/firebase-config.js` e `js/drive-config.js` = chaves do usuário (NUNCA substituir).
`js/app.js` = menu, rotas, barra inferior por perfil. `js/util.js`, `js/auth.js`, `js/firebase.js`.
`js/core/` = lógica pura e testável (financas, estoque-calc, estoque, gtin, importar, custos, producao, ponto, equipe, rotinas, nfe, caixa, caixa-dados, foto, scanner, etiquetas, scripts).
`js/modules/` = telas: inicio, tarefas, fornecedores, patrimonio, financeiro, societario, estoque, cardapio, portal, equipe, relatorios, rotinas, caixa, contas, usuarios.
Padrão de módulo: `export async function render(el, {perfil})` que devolve uma função de limpeza. Eventos delegados em um `#raiz` interno. Listas com `onSnapshot`. Toda ação importante chama `auditar()`.

## Perfis
admin (sócios: tudo, vê preços/custos/financeiro), gerente (operação sem valores; edita fichas, produz, confere, fecha caixa), funcionario (consulta e executa). `usuarios/{uid}`: nome, email, papel, ativo, conferente.

## Coleções do Firestore
usuarios, config (geral, recebimentos), auditoria, tarefas, fornecedores, orcamentos, patrimonio, categorias_fin, lancamentos, reembolsos, insumos, insumos_custos(+historico), lotes, movimentacoes, compras, recebimentos, contagens, receitas, receitas_precos, comunicados, manual, funcionarios, ponto/{uid}/registros, ajustes_ponto, rotinas, rotinas_exec, prejuizos, cartoes, faturas, contas, fechamentos, fechamentos_status, recebiveis.

## Decisões de negócio
Aportes = empréstimos sem juros (não são capital). Reembolso exige aprovação dos 2 sócios. Custo do insumo = último preço pago; custo de pratos calculado na hora em cascata. Saída de estoque por PEPS (vence primeiro sai primeiro). Preços/custos só para sócios. Compra no cartão só sai do caixa ao pagar a fatura. Fechamento diário pelo gerente ou sócio; só sócio reabre. Taxas/prazos de recebimento configuráveis (começam zeradas). Avisos só dentro do sistema. Ponto: hora do servidor, ajuste aprovado por outra pessoa, original preservado.

## Como trabalhar comigo (assistente)
Respostas curtas. Entregar por fase pequena em .zip + guia ATUALIZAR-FASEx.md. Testar a lógica pura com node. Não reapresentar arquivos já entregues. Avisar sempre: não substituir firebase-config/drive-config e publicar firestore.rules. Dizer com honestidade o que não foi testado e as limitações.

## Estado das fases
Concluídas: 1 a 8, 10B (facial: js/core/facial.js + js/quiosque.js com face-api via CDN; modelo do rosto em biometria/{uid} legível só pelo dono; consentimentos/{uid}; registros com verificacao "facial+senha"|"senha" e foto privada no Drive; termo em PDF), 10A (ponto no tablet: ponto.html + js/quiosque.js; conta com papel "quiosque" lista os nomes; o tablet entra por instantes com a conta do funcionário numa instância Firebase secundária; origem "quiosque"; config/ponto.permitirCelular), 9A (Caixa, Contas a pagar, Cartão) e 9B (cartão e forma no Financeiro, entradas do fechamento somadas ao saldo via core/caixa-dados.js, horário na ficha).
Próximas (fases menores):
- 10C: histórico de 5 anos, visão do funcionário, ajuste só pelos sócios.
- 11A: IA lê nota fiscal (foto/arquivo/XML já existe). 11B: assistente de IA geral para sócios ("quanto paguei de mussarela?", "quanto gastei de energia?"), depois liberável ao gerente. Preferência: gratuito (ex.: Gemini via Apps Script).
- 12: backup automático para o Google Drive.
- 13A: offline leitura (cardápio, POP, estoque, tarefas). 13B: offline escrita (baixas, rotinas, prejuízos).
