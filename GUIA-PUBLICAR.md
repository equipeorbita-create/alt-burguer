# Como atualizar o GitHub com dois cliques

## Configuração (só uma vez)

1. **Instale o Git para Windows:** https://git-scm.com/download/win (pode clicar em Next em tudo).
2. **Crie o repositório no GitHub:**
   - Entre em https://github.com > botão **New**.
   - Nome: `alt-burguer`.
   - Deixe **vazio**: não marque "Add a README" nem outros arquivos.
   - Clique em **Create repository** e copie o endereço que termina em `.git`
     (ex.: `https://github.com/SEU-USUARIO/alt-burguer.git`).
3. **Coloque o `publicar.bat` dentro da pasta `alt-burguer`** (a mesma que tem o `index.html`).
4. **Dê dois cliques no `publicar.bat`.**
   - O Windows pode avisar que é um arquivo desconhecido: clique em **Mais informações > Executar assim mesmo**. O arquivo é só texto e você pode abri-lo no Bloco de Notas para conferir.
   - Cole o endereço do repositório quando ele pedir.
   - Informe seu nome e e-mail do GitHub.
   - Na primeira vez abre uma janela para você entrar na sua conta do GitHub. Entre e autorize.
5. **Ative o site (uma vez):** no repositório, **Settings > Pages** > Source: **Deploy from a branch** > branch `main`, pasta `/ (root)` > **Save**.
6. No Firebase, em **Authentication > Configurações > Domínios autorizados**, adicione `SEU-USUARIO.github.io`.

## Rotina a cada atualização

1. Baixe o zip da fase nova.
2. Extraia e copie os arquivos para dentro da pasta `alt-burguer`, substituindo os antigos.
   **Nunca substitua o `js/firebase-config.js`.**
3. Dê dois cliques no `publicar.bat`.
4. Espere 1 a 2 minutos e abra o site com **Ctrl + F5**.

## Importante

- O `publicar.bat` **não** atualiza as regras do Firebase. Quando uma fase trouxer um `firestore.rules` novo, cole-o em **Firestore Database > Regras** e clique em **Publicar**.
- O repositório do GitHub Pages gratuito é público: nunca coloque senhas dentro dos arquivos. As chaves do `firebase-config.js` podem ficar públicas, pois quem protege os dados são as regras.
- Os arquivos `.zip` não são enviados ao GitHub (o `publicar.bat` já os ignora).
- Se aparecer "NAO FOI POSSIVEL ENVIAR", copie a mensagem e me mande.
