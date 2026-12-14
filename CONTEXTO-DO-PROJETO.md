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
`js/core/` = lógica pura e testável (financas, estoque-calc, estoque, gtin, importar, custos, producao, ponto, equipe, rotinas, nfe, caixa, caixa-dados, foto, scanner, etiquetas, scripts, facial, ponto-edicao, nota-ia, ia, assistente, offline, fila, fila-dados, inicio-config, compras-sugeridas, escala, resumo-dia).
`js/modules/` = telas: inicio, tarefas, fornecedores, patrimonio, financeiro, societario, estoque, cardapio, portal, equipe, relatorios, rotinas, caixa, contas, usuarios.
Padrão de módulo: `export async function render(el, {perfil})` que devolve uma função de limpeza. Eventos delegados em um `#raiz` interno. Listas com `onSnapshot`. Toda ação importante chama `auditar()`.

## Perfis
admin (sócios: tudo, vê preços/custos/financeiro), gerente (operação sem valores; edita fichas, produz, confere, fecha caixa), funcionario (consulta e executa). `usuarios/{uid}`: nome, email, papel, ativo, conferente.

## Coleções do Firestore
usuarios, config (geral, recebimentos), auditoria, tarefas, fornecedores, orcamentos, patrimonio, categorias_fin, lancamentos, reembolsos, insumos, insumos_custos(+historico), lotes, movimentacoes, compras, recebimentos, contagens, receitas, receitas_precos, comunicados, manual, funcionarios, ponto/{uid}/registros, ajustes_ponto, rotinas, rotinas_exec, prejuizos, cartoes, faturas, contas, fechamentos, fechamentos_status, recebiveis, preferencias, folgas, ponto_edicoes.

## Decisões de negócio
Aportes = empréstimos sem juros (não são capital). Reembolso exige aprovação dos 2 sócios. Custo do insumo = último preço pago; custo de pratos calculado na hora em cascata. Saída de estoque por PEPS (vence primeiro sai primeiro). Preços/custos só para sócios. Compra no cartão só sai do caixa ao pagar a fatura. Fechamento diário pelo gerente ou sócio; só sócio reabre. Taxas/prazos de recebimento configuráveis (começam zeradas). Avisos só dentro do sistema. Ponto: hora do servidor, ajuste aprovado por outra pessoa, original preservado.

## Como trabalhar comigo (assistente)
Respostas curtas. Entregar por fase pequena em .zip + guia ATUALIZAR-FASEx.md. Testar a lógica pura com node. Não reapresentar arquivos já entregues. Avisar sempre: não substituir firebase-config/drive-config e publicar firestore.rules. Dizer com honestidade o que não foi testado e as limitações.

## Estado das fases
Concluídas: 1 a 8, 15 (Estoque>Lista de compras via core/compras-sugeridas.js + alerta de CMV após compra e bloco no Início; resumo do dia core/resumo-dia.js; Equipe>Escala/Frequência core/escala.js com coleção folgas {uid,data,tipo,obs} id uid_data, tolerâncias 10/15 min; blocos pontohoje, resumo, compras, cmv), 14 (Início personalizável: core/inicio-config.js catálogo ATALHOS/BLOCOS + padrões por perfil, preferencias/{uid}, deep link por sessionStorage alt_aba e abaInicial() nos módulos estoque/portal/rotinas; ponto no tablet com rosto direto: a conta do tablet lê biometria e histórico e grava registro com metodo "facial"; senha só como alternativa), 13B (fila offline: core/fila.js puro + core/fila-dados.js em localStorage "alt_fila_v1"; só baixa de estoque, item de rotina sem foto e prejuízo; chip "N pendentes" e envio automático ao voltar; ponto e demais telas só online), 13A (offline leitura: firebase.js com persistentLocalCache multi-aba, sw.js na raiz com lista ARQUIVOS (atualizar ao criar arquivos novos e trocar VERSAO), core/offline.js com faixa e barreira de escrita via whitelist SO_LEITURA de data-act; ao sair limpa o cache local; ponto no tablet exige internet), 12 (Backup: apps-script/Backup.gs com conta de serviço SA_JSON, gatilho diário 3h, 30 arquivos .json no Drive sem biometria; tela js/modules/backup.js lê config/backup; restauração NÃO automatizada), 11B (menu Assistente IA: js/modules/assistente.js + core/assistente.js monta texto dos últimos 18 meses; Apps Script ação perguntar com Gemini; gerente só se config/assistente.gerente=true e sem valores em dinheiro), 11A (Compra rápida > "Ler nota com IA": foto/PDF -> Apps Script ação ler_nota -> Gemini, chave GEMINI_KEY em Propriedades do script, só sócios; core/nota-ia.js puro + core/ia.js; preenche a compra como o XML e o sócio confere), 10C (ponto_edicoes: só sócios editam/anulam/incluem com motivo, original preservado, core/ponto-edicao.js; histórico de 5 anos e "Meu histórico" no Portal; ajustes só aprovados por sócios), 10B (facial: js/core/facial.js + js/quiosque.js com face-api via CDN; modelo do rosto em biometria/{uid} legível só pelo dono; consentimentos/{uid}; registros com verificacao "facial+senha"|"senha" e foto privada no Drive; termo em PDF), 10A (ponto no tablet: ponto.html + js/quiosque.js; conta com papel "quiosque" lista os nomes; o tablet entra por instantes com a conta do funcionário numa instância Firebase secundária; origem "quiosque"; config/ponto.permitirCelular), 9A (Caixa, Contas a pagar, Cartão) e 9B (cartão e forma no Financeiro, entradas do fechamento somadas ao saldo via core/caixa-dados.js, horário na ficha).
Próximas (fases menores):
- Plano de fases e sugestões concluídos. Próximos passos: corrigir problemas dos testes, mais ideias do dono.


## Fase 16 (feita): Redesign UX/UI
- Novo design system em `css/app.css` (tokens `:root`; `.btn` principal, `.btn-alt` secundário, `.btn-danger`, `.btn-ghost`; `.tag` ok/bad/warn/info; `#abas` faixa rolável; tabelas viram cartões no celular; janelas viram folha inferior).
- Shell novo: `app.html` + `js/app.js` (menu agrupado e recolhível `alt_menu` no localStorage, barra superior com caminho, busca Ctrl+K usando MODULOS e ATALHOS com aba, barra inferior no celular, gaveta "Mais", esqueleto de carregamento, `rotularCampos` para acessibilidade). Ícones em `js/core/icones.js`.
- MODULOS em app.js ganhou `grupo` ("", "op", "gestao", "sistema") e `desc`.
- CSS: elementos (h1/h2/h3/table) usam prefixo `body` para vencer o preflight do Tailwind CDN; classes de botão também (`body .btn`).
- Ferramentas de teste visual (não publicadas) em `docs/ux-ui-review/harness/` (Firebase simulado, dados fictícios, Playwright). Relatório em `docs/ux-ui-review/relatorio/`.
- Pendente: aplicar `.btn-danger` nos botões Excluir, reorganizar conteúdo interno de cada módulo, testar com dados reais e Safari.

## Fase 17 (preparada): domínio próprio
- Hospedagem planejada: Hostinger (plano Unlimited), subdomínio sistema.grupoaltfood.com (SSL já ativo). Domínio raiz reservado para futuro site público (sem página por enquanto).
- Arquivo `.htaccess` na raiz (HTTPS, cache, cabeçalhos, bloqueia /docs e /apps-script). Guia ATUALIZAR-FASE17.md (Git do hPanel ou upload manual). Firebase: autorizar o domínio novo.
- Sem manifest.webmanifest hoje (não é instalável como app); o PDF de funcionalidades que diz "instalável" está impreciso.

## Fase 17B (feita): excluir usuários
- Usuários > botão Excluir (admin) -> Apps Script `excluir_usuario` (Code.gs `excluirUsuario`): confere admin, bloqueia a si, sócios e quem tem ponto; apaga Auth + usuarios/biometria/preferencias. Exige papel "Administrador do Firebase Authentication" na conta de serviço. `usuarioDe` agora devolve uid. `tokenServico(escopo)` aceita escopo.
- Migrar.gs: troca única de e-mail mantendo UID (simularMigracaoEmails / migrarEmails). Domínio novo: grupoaltfood.com. sw.js VERSAO alt-17-1.
