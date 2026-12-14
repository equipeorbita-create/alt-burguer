# Fase 10B: Reconhecimento facial, termo de consentimento e foto de evidência

## Como funciona no tablet
**Nome → senha → rosto → registrar.**
- **Primeiro acesso:** depois da senha, aparece o **termo de consentimento (resumo)**. Se a pessoa aceitar, o tablet captura 4 imagens do rosto e guarda só um **modelo matemático (128 números, não é foto)**. Se não aceitar, bate o ponto só com a senha.
- **Próximos acessos:** a câmera reconhece o rosto em poucos segundos. Se reconhecer, mostra só o próximo passo (entrada, intervalo, saída).
- **Rosto não reconhecido** (ou sem câmera): a pessoa pode tentar de novo ou **registrar só com a senha**. Esse registro fica marcado **"sem facial"** para os sócios e o gerente conferirem.
- **Foto de evidência** com data, hora e nome a cada registro, enviada para uma **pasta privada** do Drive ("ALT BURGUER - Fotos > Ponto").
- Registros ficam guardados e **não podem ser apagados** (5 anos ou mais).

## O que mudou nas telas
- **Equipe > Funcionários:** coluna **Rosto** (cadastrado/pendente) e botão **Redefinir** (só sócios): apaga o modelo e a pessoa recadastra no tablet, aceitando o termo de novo.
- **Equipe > Espelho de ponto:** cada registro mostra a etiqueta **"sem facial"** quando for o caso e o link **"foto"** da evidência; o CSV também marca.
- **Segurança:** o modelo do rosto só pode ser lido pela **própria pessoa** (nem os sócios leem); sócios só podem apagá-lo. O aceite do termo fica gravado com a hora do servidor.
- **Termo completo em PDF** (`Termo-de-Consentimento-Biometrico-ALT-BURGUER.pdf`, no papel timbrado): preencha os campos entre colchetes (razão social, CNPJ, contato, prazo das fotos), imprima, e arquive uma via assinada de cada funcionário. **Recomendo que um advogado ou o contador revise** antes de usar.

## Como atualizar
1. Substitua: `js/quiosque.js`, `js/core/foto.js`, `js/modules/equipe.js`, `firestore.rules`, `apps-script/Code.gs`. Adicione: `js/core/facial.js`.
2. **Não substitua** `firebase-config.js` nem `drive-config.js`. **Publique o novo `firestore.rules`.**
3. **Atualize o script do Google** (para a foto do ponto ficar privada): abra o script > cole o novo `Code.gs` mantendo suas duas chaves no topo > **Implantar > Gerenciar implantações > Editar > Nova versão > Implantar**.
4. **Compartilhe a pasta privada** com o outro sócio: no Google Drive, abra "ALT BURGUER - Fotos > Ponto" > Compartilhar > e-mail Google do sócio. Sem isso só o dono do script abre as fotos.
5. Envie ao GitHub e atualize o tablet (Ctrl + F5). Na primeira vez o navegador **pede permissão da câmera**: toque em Permitir.

## Checklist
- [ ] Primeiro acesso: termo aparece; ao aceitar, o rosto é cadastrado e a coluna **Rosto** vira "cadastrado".
- [ ] Segunda batida: o rosto é reconhecido e o registro aparece em Equipe com o link **foto** (pasta Ponto no Drive).
- [ ] Outra pessoa na frente da câmera (com a senha do colega): **não reconhece**; só deixa registrar com a senha e fica **"sem facial"**.
- [ ] Recusar o termo: bate só com a senha, marcado "sem facial".
- [ ] Sócio **Redefinir rosto**: a pessoa recadastra no tablet.
- [ ] Câmera bloqueada: aparece a opção de registrar só com senha.

## Limitações (importante)
- **Não é um sistema certificado.** O reconhecimento roda no navegador e **não detecta foto ou vídeo de outra pessoa na tela** (sem "prova de vida"). Por isso existem a senha, a foto de evidência e a marcação "sem facial" para os sócios conferirem. Se quiser mais rigor, dá para aumentar o rigor da comparação (`LIMIAR` em `js/core/facial.js`, hoje 0,5; menor = mais rígido).
- Rosto é **dado sensível (LGPD)**: o consentimento é voluntário e **precisa existir alternativa sem rosto** (a senha com conferência). Mantenha o termo assinado arquivado.
- O reconhecimento baixa uma biblioteca e os modelos (~7 MB) da internet na primeira vez: o tablet precisa de internet e de uma câmera frontal. Pouca luz ou boné/óculos escuros atrapalham.
- Regras trabalhistas do ponto (Portaria 671/2021 e atualizações): confirme com o contador se este controle pode valer como registro oficial.

## Próxima: Fase 10C
Histórico de 5 anos com visão fácil para o funcionário, visualização completa para sócios e gerente e **ajuste de horário só pelos sócios** (original preservado).
