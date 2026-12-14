# Fase 13A: Funcionar sem internet (somente leitura)

## O que faz
- Se a internet cair, o sistema **abre e mostra o que você já tinha aberto antes** naquele aparelho: cardápio e fichas, manual, estoque, tarefas, rotinas, avisos, etc.
- Aparece uma **faixa preta no topo**: "Sem internet. Modo consulta". Quando a conexão volta, ela some sozinha.
- Sem internet, tudo que **grava** (salvar, baixar estoque, marcar tarefa, bater ponto, fechar caixa...) fica **bloqueado** com um aviso. Ficam liberados só botões de consulta (imprimir, ver detalhes, exportar CSV, ver preços e lotes, modo cozinha).
- O **ponto no tablet exige internet** (para valer a hora certa do servidor).
- **Ao sair da conta, o sistema apaga a cópia local dos dados** daquele aparelho (importante em celular ou tablet compartilhado).

## Como atualizar
1. Adicione na raiz do site: `sw.js`. Adicione `js/core/offline.js`. Substitua: `js/app.js`, `js/firebase.js`, `js/auth.js`, `js/quiosque.js`.
2. Não mexa em `firebase-config.js` nem `drive-config.js`. **Não há mudança em `firestore.rules` nem no Apps Script.**
3. Envie ao GitHub, abra o sistema **com internet**, atualize (Ctrl + F5) e navegue pelas telas que quer ter offline (o aparelho guarda o que for aberto). Feche e abra de novo uma vez para o sistema offline ser ativado.

## Como testar
- [ ] Abra o sistema online, entre no Estoque, Cardápio e Tarefas.
- [ ] No navegador do computador: F12 > Rede > marque **Offline** (ou ligue o modo avião no celular). Atualize a página: o sistema abre, a faixa preta aparece e as telas que você já tinha aberto mostram os dados.
- [ ] Tente salvar algo: aparece "Sem internet: só consulta".
- [ ] Volte a internet: a faixa some e tudo funciona normal.
- [ ] Sair da conta e entrar de novo exige internet (a cópia local é apagada ao sair).

## Limitações (importante)
- **Só aparece o que já foi aberto naquele aparelho com internet.** Uma tela nunca aberta, ou outro mês/filtro que nunca foi carregado, fica vazia ou com erro offline.
- **O primeiro login precisa de internet.** Depois, enquanto você não sair da conta, o sistema abre offline.
- A cópia local vive no navegador. Se a pessoa limpar os dados do navegador, ela some (basta abrir online de novo).
- Telas em tempo real (como "Hoje" no ponto) mostram o último estado conhecido, não o atual.
- O **assistente de IA, backup, leitura de nota e fotos no Drive** precisam de internet.
- Depois que você atualizar os arquivos do sistema, a primeira abertura com internet baixa a versão nova; se mexer em muitos arquivos de uma vez, troque o número `VERSAO` em `sw.js`.
- Só testei a sintaxe dos arquivos. **O modo offline real (cache do navegador, faixa, bloqueios) não foi testado**: teste primeiro no computador, como descrito acima.

## Próxima: Fase 13B
Gravar sem internet: baixas de estoque, rotinas e prejuízos ficam numa fila e sobem quando a conexão voltar (o ponto continua só online).
