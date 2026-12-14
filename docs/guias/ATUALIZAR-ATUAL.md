# Atualização atual: Fase 17C (tela de Usuários)

Este guia vale só para a última fase. As fases anteriores já estão no ar e não precisam ser refeitas.

## O que mudou na Fase 17C
- Tela **Sistema > Usuários** reorganizada: o cadastro fica em cima, e a lista de cadastrados ocupa a tela inteira, sem colunas.
- O campo de e-mail mostra **@grupoaltfood.com fixo**. Você digita só o prefixo.
- Sem mudança no servidor, no Firebase ou no Apps Script.

## Como atualizar
1. Substitua no repositório (ou suba na Hostinger) **somente**: `js/modules/usuarios.js`.
2. Não mexa em `js/firebase-config.js`, `js/drive-config.js`, `firestore.rules` nem no Apps Script.
3. No navegador, atualize com **Ctrl + F5**.

## Checklist
- [ ] A tela de Usuários mostra o cadastro em cima e a lista embaixo.
- [ ] No cadastro, o e-mail mostra `@grupoaltfood.com` depois do campo de prefixo.
- [ ] Criar um usuário de teste com prefixo `teste` gera `teste@grupoaltfood.com`.

## Pré-requisitos já feitos
- Fase 17 (domínio próprio, `.htaccess`, migração de e-mails) e Fase 17B (botão Excluir, com a permissão "Administrador do Firebase Authentication" na conta de serviço `backup-alt`).

## Limites
Testado só com dados simulados, não contra o seu Firebase real. Confira o checklist antes de usar com pessoas de verdade.
