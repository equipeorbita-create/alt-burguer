# Fase 10C: Histórico de 5 anos, visão do funcionário e edição de horário só pelos sócios

## O que muda
- **Só os sócios alteram horários.** Aprovar ajustes ("esqueci de bater") agora também é só dos sócios; o gerente só visualiza.
- **Equipe > Espelho de ponto (sócios):** ao lado de cada registro há o botão **editar** (alterar horário/tipo ou **anular**) e, em cada funcionário, **+ Incluir registro** (quando a pessoa não conseguiu bater). O **motivo é obrigatório**.
- **O original nunca é apagado.** Cada edição vira um documento novo em `ponto_edicoes` (com seu nome e a hora do servidor) e **ninguém consegue alterá-lo ou apagá-lo**. Na tela aparece "editado (era 17:00)" e, no fim da página, o **Histórico de alterações de horário** (quem, quando, de/para, motivo). O CSV também marca os editados.
- **Histórico de 5 anos:** o seletor de mês aceita até 5 anos para trás (sócios e gerente veem todos; o gerente não edita).
- **Portal > Ponto (funcionário):** novo cartão **Meu histórico**, com escolha do mês, total de horas e dias. Se a direção ajustou algo, ele vê **"ajustado (era 17:00)"**, e os registros anulados aparecem com o motivo. Ele só vê o próprio.

## Como atualizar
1. Adicione `js/core/ponto-edicao.js` e substitua `js/modules/equipe.js`, `js/modules/portal.js`, `firestore.rules`.
2. Não mexa em `firebase-config.js` nem `drive-config.js`. **Publique o novo `firestore.rules`.**
3. Envie ao GitHub e atualize a página (Ctrl + F5).

## Checklist
- [ ] Como sócio: Equipe > Espelho de ponto, clique **editar** num registro, altere a hora com motivo. Aparece "editado (era ...)" e a linha no histórico de alterações.
- [ ] **Anular** um registro: ele some do total e o motivo fica no histórico.
- [ ] **+ Incluir registro** para completar um turno incompleto.
- [ ] Como gerente: vê tudo, mas **sem botões de editar** e sem aprovar ajustes.
- [ ] Como funcionário: Portal > Ponto > **Meu histórico** mostra o mês, com o horário original nos ajustados.
- [ ] Escolha um mês antigo: mostra "Sem registros" ou os dados daquele mês.

## Limitações
- Só testei a lógica pura (aplicar edições, validar) com node: passou. As telas e as regras **não foram testadas com seu Firebase**.
- Edições feitas por um sócio valem também para o horário "de hoje" e para o total. O total do mês considera o horário já editado.
- Os dados ficam guardados enquanto você não os apagar: as regras já impedem apagar/alterar registros e edições. O limite de 5 anos é só o de consulta nas telas; não há exclusão automática.
- Confirme com o contador se este controle atende às regras de ponto da empresa.

## Faltam
11A (IA lê nota fiscal), 11B (assistente de IA), 12 (backup automático no Drive), 13A (offline leitura) e 13B (offline escrita).
