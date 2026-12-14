# Fase 17: Colocar o sistema em sistema.grupoaltfood.com (Hostinger)

Nenhum código do sistema muda. Só entra o arquivo `.htaccess` (HTTPS obrigatório, cache correto, cabeçalhos de segurança e bloqueio de pastas internas).

## 1) Subir os arquivos
**Opção A: Git (recomendada, mantém o fluxo do GitHub)**
1. hPanel > **Avançado > Git**. Repositório: a URL do seu GitHub; branch: a que você usa (main). Pasta de destino: a pasta do subdomínio (em **Domínios > Subdomínios** aparece o nome, algo como `public_html/sistema`). A pasta precisa estar vazia.
2. Clique em **Criar** e depois **Implantar**. Para atualizar no futuro: envie ao GitHub como sempre e clique em **Implantar** (ou ative a implantação automática/webhook).
3. Se o repositório for privado, a Hostinger mostra uma chave de implantação para você cadastrar no GitHub (Settings > Deploy keys).

**Opção B: manual**: Gerenciador de Arquivos > pasta do subdomínio > enviar o `.zip` do projeto e extrair. Cada atualização repete isso.

Seu `firebase-config.js` e `drive-config.js` precisam estar no que for enviado (como já estão no GitHub).

## 2) Firebase
Console do Firebase > **Authentication > Configurações > Domínios autorizados > Adicionar domínio**: `sistema.grupoaltfood.com`. (Necessário para o link de redefinir senha.)

## 3) Conferir
- [ ] `https://sistema.grupoaltfood.com` abre o login (com cadeado). `http://` redireciona para `https://`.
- [ ] Entra com seu usuário; Início e Estoque carregam dados.
- [ ] No tablet, o ponto facial abre a câmera (peça a permissão quando aparecer).
- [ ] `https://sistema.grupoaltfood.com/docs/` e `/apps-script/` dão "não encontrado".
- [ ] Após publicar uma mudança, Ctrl + F5 mostra a versão nova.

## 4) Troca das pessoas
O navegador guarda sessão, fila offline e atalhos **por endereço**. No endereço novo todos entram de novo e precisam refazer o atalho na tela inicial do celular. Faça a troca sem baixas ou rotinas pendentes de envio. Mantenha o GitHub Pages no ar alguns dias como reserva.

## Limites
Não consigo ver sua conta da Hostinger daqui; os passos seguem o hPanel padrão e os nomes dos menus podem variar um pouco. Se algo não bater, mande um print.
O sistema ainda **não** tem manifesto de app (instalar como app com ícone próprio). Dá para fazer em fase pequena.
