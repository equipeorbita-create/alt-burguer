# Fase 17B: Excluir usuários (Sistema > Usuários, só sócios)

## O que muda
- Botão **Excluir** (vermelho) em cada linha da equipe. Apaga o **login**, o cadastro, o **rosto** cadastrado e as preferências da pessoa.
- **Não exclui** quem já tem registros de ponto (eles precisam ser guardados): aparece o aviso para usar **Desativar**. Também não exclui a si mesmo nem sócios.
- A exclusão passa pelo Apps Script, que confere se quem pediu é sócio. A coluna de botões agora quebra linha e o campo Perfil ficou legível.

## Como atualizar
1. **Apps Script**: substitua o `Code.gs` (mantenha seu `API_KEY` e `PROJECT_ID` preenchidos). **Implantar > Gerenciar implantações > editar (lápis) > Nova versão > Implantar** (a URL continua a mesma).
2. **Permissão** (uma vez): Google Cloud > IAM, na conta de serviço `backup-alt`, adicione o papel **Administrador do Firebase Authentication**. Aguarde ~2 min.
3. Substitua no GitHub/Hostinger: `js/modules/usuarios.js` e `sw.js`. Atualize com Ctrl + F5.
4. Sem mudança em `firestore.rules`.

## Sobre trocar os e-mails à mão
Se ninguém usou o sistema ainda, dá para fazer à mão: crie cada pessoa de novo em **Usuários** com o e-mail novo e exclua a antiga com este botão. Funciona para funcionários, gerente e tablet. Para os **sócios**, o caminho à mão é pior (o cadastro de sócio é criado no Firebase com o mesmo código interno); para eles o script `Migrar.gs` (zip anterior) é mais seguro. Se você já cadastrou rostos, tarefas ou lançamentos, prefira o script, que preserva tudo.

## Checklist
- [ ] Excluir um usuário de teste sem ponto: some da lista e não consegue mais entrar.
- [ ] Tentar excluir alguém com ponto: aparece o aviso para desativar.
- [ ] Botão Excluir fica desabilitado em você e nos sócios.

## Limites
Não testei contra o seu Firebase (só a tela, com dados simulados, e a sintaxe do script). Fotos de evidência do ponto no Drive não são apagadas na exclusão.
