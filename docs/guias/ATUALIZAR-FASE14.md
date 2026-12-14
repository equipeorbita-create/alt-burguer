# Fase 14: Nova tela inicial (editável) e ponto com reconhecimento facial direto

## 1) Tela inicial nova
- **Atalhos grandes** no topo, com os botões mais usados: Assistente IA, Compra rápida, Fechar o caixa, Contas a pagar, Financeiro, Avisos e manual, Baixa de estoque, Meu dia, Reportar prejuízo, Bater ponto, Cardápio, Tarefas, Backup e outros. Cada atalho **abre direto na aba certa** (ex.: Compra rápida abre Estoque já na aba Compra rápida).
- **Blocos de informação** embaixo: estoque baixo e vencendo, tarefas, próximos prazos, implantação, prejuízos novos, saldo em caixa, **vendas do último fechamento**, **contas vencidas e a vencer em 7 dias**, reembolsos, orçamentos e patrimônio.
- Botão **Personalizar**: cada pessoa marca o que quer ver e muda a ordem com ↑ ↓. **Voltar ao padrão** restaura. A escolha é **só da pessoa**, fica salva na conta (e no aparelho, para funcionar offline).
- Cada perfil só vê o que pode: o funcionário não vê dinheiro; o gerente só vê o Assistente se os sócios liberaram; "Conferir recebimento" aparece para gerente e para o funcionário marcado como conferente.
- **Alertas "Estou ciente" e compras aguardando conferência continuam sempre no topo** e não podem ser escondidos.
- Padrão: **Sócios:** Assistente IA, Compra rápida, Fechar o caixa, Contas a pagar, Financeiro, Avisos + blocos financeiros. **Gerente:** Fechar caixa, Baixa, Meu dia, Conferir recebimento, Bater ponto, Cardápio. **Funcionário:** Bater ponto, Meu dia, Reportar prejuízo, Baixa, Avisos, Cardápio.

## 2) Ponto no tablet: rosto direto
- Ao tocar no nome, **quem já tem rosto cadastrado vai direto para a câmera**, sem senha.
- Se reconhecer: escolhe entrada/intervalo/saída. **Sem senha.**
- Se **não reconhecer** (ou a câmera não abrir), aí sim pede a **senha**, e o registro fica marcado **"sem facial"**.
- **Primeiro acesso** (sem rosto cadastrado): continua nome > senha > termo > cadastro do rosto.
- **Importante sobre segurança:** para reconhecer sem senha, a **conta do tablet** passou a poder **ler os modelos de rosto** (números, não fotos) e **o histórico de ponto** dos funcionários, e a **gravar o ponto** de quem foi reconhecido. Antes, só a própria pessoa lia o seu modelo. Por isso **proteja a senha da conta do tablet** e deixe o tablet em local vigiado. O reconhecimento continua sendo feito no próprio tablet e **não tem "prova de vida"** (uma foto/vídeo de outra pessoa pode enganar): as fotos de evidência de cada registro continuam sendo a conferência dos sócios.

## Como atualizar
1. Adicione: `js/core/inicio-config.js`. Substitua: `js/modules/inicio.js`, `js/modules/estoque.js`, `js/modules/portal.js`, `js/modules/rotinas.js`, `js/quiosque.js`, `sw.js`, `firestore.rules`.
2. Não mexa em `firebase-config.js` nem `drive-config.js`. **Publique o novo `firestore.rules`** (obrigatório para o ponto facial direto e para salvar a personalização). Sem mudança no Apps Script.
3. Envie ao GitHub e atualize (Ctrl + F5, e no tablet também).

## Checklist
- [ ] Início: aparecem os atalhos do seu perfil; toque em "Compra rápida" e abre direto a aba certa.
- [ ] **Personalizar**: tire um atalho, mude a ordem, salve; recarregue e confira. "Voltar ao padrão" restaura.
- [ ] Como funcionário: não aparece nada de dinheiro.
- [ ] Tablet: toque no nome de alguém **com rosto cadastrado**: a câmera abre sem pedir senha; ao reconhecer, registra.
- [ ] Rosto não reconhecido > "Continuar só com a senha": pede a senha e o registro fica "sem facial" no espelho de ponto.
- [ ] Quem **não** tem rosto cadastrado continua pedindo a senha e oferecendo o cadastro.

## Limitações
- Só testei com node a lógica da personalização (padrões por perfil, filtros, ordem). **A tela, as regras novas e o tablet não foram testados.**
- Se o `firestore.rules` não for publicado, o tablet cai sozinho para o modo com senha e a personalização salva só no aparelho.
- Blocos buscam os dados ao abrir a tela inicial: quanto mais blocos, mais leituras do Firebase (plano gratuito tem folga para uso normal).
