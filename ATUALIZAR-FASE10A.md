# Fase 10A: Ponto no tablet da entrada (nome e senha)

## Como funciona
O tablet fica em uma página própria (`ponto.html`). O funcionário **toca no nome, digita a senha**, e escolhe **Entrada, Início do intervalo, Fim do intervalo ou Saída** (o sistema só oferece o próximo passo). Aparece a confirmação com a hora. A tela volta sozinha para a lista.
- A **senha é a do login do funcionário** (a que você cadastra em Usuários; ele troca por "Esqueci minha senha"). Quem confere é o próprio Firebase, não o tablet.
- A **hora vem do servidor**, o registro fica com origem "quiosque" e vale como qualquer outro (aparece no Portal dele, em Equipe e nos relatórios).
- Depois de **5 senhas erradas** o nome fica bloqueado por 1 minuto.
- **Equipe > Funcionários** ganhou a chave **"Ponto pelo celular"**: ao **bloquear**, só vale o ponto do tablet (o "Esqueci de bater" continua funcionando).

## Como montar o tablet (uma vez)
1. **Usuários > Novo usuário:** crie uma conta com o perfil **"Tablet de ponto"** (e-mail e senha só do tablet, ex.: ponto@suaempresa.com).
2. Substitua os arquivos do zip, **publique o novo `firestore.rules`**, envie ao GitHub e atualize.
3. No tablet, abra o `index.html` do sistema e **entre com a conta do tablet**: ele vai direto para a tela de ponto e fica logado.
4. Deixe a página fixa: no **iPad**, "Acesso Guiado"; no **Android**, "Fixar tela". Adicione à tela inicial se quiser.
5. (Opcional) Em **Equipe > Funcionários**, bloqueie o ponto pelo celular.

## Checklist
- [ ] Conta "Tablet de ponto" entra e vai direto para a tela com o relógio e os nomes. Ela **não** vê mais nada do sistema.
- [ ] Nome + senha certa: mostra só o próximo passo; registrar mostra a hora; o registro aparece em Equipe e no Portal do funcionário.
- [ ] Senha errada: mensagem; após 5 erros, bloqueio de 1 minuto.
- [ ] Sequência correta: depois de "Entrada" só oferece Intervalo ou Saída.
- [ ] Com o celular bloqueado, o Portal mostra "bata no tablet".

## Limitações (a 10B resolve a maior)
- **Sem rosto ainda:** quem souber a senha de um colega consegue bater por ele. A **10B** adiciona o reconhecimento facial, a foto de evidência a cada batida e o termo de consentimento.
- **Excesso de tentativas:** o Firebase pode bloquear **temporariamente** o login de uma pessoa se alguém errar a senha dela muitas vezes.
- **Precisa de internet** no tablet (o modo offline é a Fase 13).
- O tablet usa a conta do funcionário só por alguns segundos e a encerra em seguida.
