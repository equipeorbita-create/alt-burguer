# Trocar os e-mails de @altburguer.com.br para @grupoaltfood.com

**Não apague e recrie os usuários.** Cada pessoa tem um código interno (UID) e é por ele que ficam ligados o ponto, o rosto cadastrado, as tarefas e o histórico. Apagando, tudo isso se perde. O script abaixo troca só o e-mail e mantém o mesmo usuário e a mesma senha.

## Passos
1. **Apps Script**: adicione o arquivo novo `Migrar.gs` e substitua `Backup.gs` (só mudou a forma de pedir permissão). Salve. Não precisa publicar versão nova.
2. **Permissão**: Google Cloud > IAM, na conta de serviço `backup-alt` (a mesma do backup), adicione o papel **Administrador do Firebase Authentication** (Firebase Authentication Admin). Aguarde ~2 min.
3. No Apps Script, escolha a função **simularMigracaoEmails** > Executar. Abra o **Registro de execução**: ele lista cada e-mail e o novo (ex.: `davi@altburguer.com.br -> davi@grupoaltfood.com`). Nada é alterado ainda. Confira a lista.
4. Escolha **migrarEmails** > Executar. O registro mostra `OK` para cada troca. Se der falha, mande o texto.
5. Teste: entre com `davi@grupoaltfood.com` e a senha de sempre.

## Depois da troca
- **Todos** entram com o e-mail novo (mesma senha). Avise a equipe.
- **Tablet de ponto**: sai e entra de novo com `ponto@grupoaltfood.com` (a senha do tablet não muda). Quem tem rosto cadastrado continua com ele.
- Em **Usuários**, o e-mail novo já aparece.
- "Esqueci a senha" manda o e-mail para o endereço novo: crie as caixas de e-mail dos sócios na Hostinger (ou redefina a senha pelo botão em Usuários).
- Novos usuários já devem ser criados com @grupoaltfood.com.

## Limites
Não rodei contra o seu Firebase (não tenho acesso); testei só a regra de troca do nome. A API de contas do Firebase pode exigir ajuste de permissão: por isso o passo 3 (simulação) vem antes. Para desfazer, troque `DOMINIO_ANTIGO` e `DOMINIO_NOVO` no topo do `Migrar.gs` e rode de novo.
