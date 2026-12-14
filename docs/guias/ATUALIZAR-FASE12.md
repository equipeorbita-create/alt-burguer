# Fase 12: Backup automático no Google Drive

## O que faz
- Todo dia, por volta das **3h da manhã**, o Apps Script copia **todos os dados do sistema** (inclusive o ponto e o histórico de custos) para um arquivo `.json` na pasta **ALT BURGUER - Backups** do Drive de quem publicou o script.
- Mantém os **30 mais recentes** (os antigos vão para a lixeira do Drive).
- **Não inclui os modelos de rosto** (biometria). Fotos já ficam no Drive e não entram no arquivo.
- Novo item **Backup** no menu (só sócios): mostra o último backup (em dia, atrasado ou falhou), o botão **Fazer backup agora** e a lista de arquivos.
- Custa **zero**: usa só o Apps Script e o Drive.

## Como atualizar
1. Adicione `js/modules/backup.js` e substitua `js/app.js`. **Não há mudança em `firestore.rules`.**
2. **Apps Script:** substitua o `Code.gs` (mantendo `API_KEY` e `PROJECT_ID` no topo) e crie um **novo arquivo de script** chamado `Backup` (botão **+ > Script**) com o conteúdo de `apps-script/Backup.gs`.
3. **Conta de serviço (uma vez):**
   1. Abra `console.cloud.google.com`, escolha o **mesmo projeto do Firebase** (o nome é o `projectId`).
   2. Menu **IAM e administrador > Contas de serviço > Criar conta de serviço**. Nome: `backup-alt`. Em "Conceder acesso", escolha o papel **Usuário do Cloud Datastore**. Concluir.
   3. Clique na conta criada > aba **Chaves > Adicionar chave > Criar nova chave > JSON**. Um arquivo é baixado. **Guarde-o com cuidado: quem tem esse arquivo lê seu banco.**
   4. No Apps Script: **Configurações do projeto (engrenagem) > Propriedades do script > Adicionar propriedade**: nome `SA_JSON`, valor = **todo o conteúdo** do arquivo JSON. Salve.
4. No editor do Apps Script, escolha a função **`ativarBackupDiario`** e clique em **Executar**. Aceite as permissões (Drive, internet e gatilhos). Ela cria o agendamento diário e já faz o **primeiro backup** (veja o resultado em "Execuções" ou na tela Backup).
5. **Implantar > Gerenciar implantações > Editar > Nova versão > Implantar** (para o botão do sistema funcionar).
6. No Drive, **compartilhe a pasta "ALT BURGUER - Backups"** com o outro sócio.
7. Envie ao GitHub e atualize (Ctrl + F5).

## Checklist
- [ ] Tela **Backup > Fazer backup agora**: aparece "Backup feito" e o status vira **em dia**.
- [ ] O arquivo aparece na pasta do Drive; abra e veja suas coleções (insumos, compras, lancamentos...). Em `biometria` não deve haver nada.
- [ ] No dia seguinte, o status continua **em dia** (sem você fazer nada). Se ficar **atrasado**, o gatilho não rodou: execute `ativarBackupDiario` de novo.
- [ ] Gerente e funcionário não veem o menu Backup.

## Limitações (importante)
- **Restaurar não é automático.** O arquivo é uma cópia legível (datas aparecem como `{"__ts": "..."}`). Se um dia precisar restaurar, traga o arquivo numa conversa comigo que eu monto o procedimento. Prefira testar com uma cópia, nunca por cima dos dados reais.
- O Apps Script tem limite de **6 minutos** por execução: serve para um negócio deste porte (dezenas de milhares de registros). Se um dia estourar, a tela mostrará "FALHOU".
- O backup fica no Drive de uma pessoa (dono do script). Se essa conta for perdida, o backup também. Por isso compartilhe a pasta com o outro sócio.
- Só testei com node as partes puras (conversão dos dados e a regra dos 30 arquivos). **A conta de serviço, o gatilho e o Drive reais não foram testados.**
- Alertas por e-mail de falha não existem: olhe a tela Backup de vez em quando (ela marca "atrasado" após 30 horas).

## Próxima: Fase 13A
Funcionar sem internet (leitura): cardápio, manual/POP, estoque e tarefas.
