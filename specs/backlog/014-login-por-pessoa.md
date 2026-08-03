# 014 — Login por pessoa

> **Status:** backlog · **Substitui:** [005](../005-acesso-por-senha/spec.md) · **Custo estimado:**
> alto

## Contexto

A senha compartilhada do MVP tem limitações registradas em
[ADR-004](../000-visao-geral.md#adr-004--senha-única-compartilhada-não-contas-de-usuário) e na
[spec 005](../005-acesso-por-senha/spec.md): o app não sabe **quem** lançou cada gasto, quem sai do
grupo mantém o acesso, e a única forma de revogar é trocar a senha de todo mundo.

Enquanto for um grupo de amigos numa viagem de duas semanas, isso é proporcional. Passa a incomodar
quando: o grupo cresce, alguém edita gasto dos outros sem rastro, ou surge "quem foi que apagou o
jantar de sexta?".

**Não implementar antes da hora.** Login individual é a feature que mais aumenta a fricção de
entrada — e fricção de entrada é o que faz app de divisão de conta morrer, porque basta uma pessoa
não se cadastrar para o registro ficar incompleto.

## User stories

- Como participante, quero entrar com meu próprio acesso e já ser reconhecido como eu.
- Como organizador, quero saber quem lançou ou alterou cada gasto.
- Como organizador, quero remover o acesso de uma pessoa sem afetar as outras.

## Requisitos funcionais

| ID | Requisito |
|---|---|
| RF-014-01 | Cada pessoa tem acesso próprio, vinculado ao seu registro de participante. |
| RF-014-02 | O acesso é criado por convite: o organizador gera um link de uso único. |
| RF-014-03 | O gasto registra quem criou e quem alterou por último, com data/hora. |
| RF-014-04 | A tela do gasto exibe essa informação. |
| RF-014-05 | O app pré-seleciona a pessoa logada como pagadora do novo gasto. |
| RF-014-06 | O organizador pode revogar o acesso de uma pessoa individualmente. |
| RF-014-07 | Revogar acesso **não** apaga o participante nem seus gastos. |
| RF-014-08 | Há dois papéis: organizador (gerencia pessoas e convites) e participante (lança gastos). |
| RF-014-09 | A sessão continua durando 30 dias, renovada a cada uso. |

## Regras de negócio

- **Convite por link de uso único**, com validade (7 dias), em vez de cadastro com e-mail e
  confirmação. Mantém a fricção baixa: a pessoa recebe o link no grupo, abre, escolhe seu nome na
  lista de participantes e define uma senha. Sem e-mail, sem confirmação, sem recuperação por
  e-mail.
- **Participante ≠ acesso.** Continuam entidades separadas: participante é quem entra na divisão;
  acesso é quem consegue usar o app. Existe participante sem acesso (a tia que não usa o app mas
  entra no rateio) e isso é normal — por isso RF-014-07.
- **Senhas com hash** (Argon2id ou bcrypt), nunca em texto puro. Esta é a diferença mais cara em
  relação à 005: sai de "comparar com env var" para "gerenciar credenciais de verdade", com
  recuperação, revogação e todo o cuidado que isso exige.
- **Auditoria é append-only:** `created_by` e `updated_by` no gasto. Histórico completo de alterações
  é outra feature, mais cara.
- **Papel mínimo (RF-014-08):** dois papéis bastam. Mais que isso é complexidade sem demanda.
- **Migração a partir da 005:** a senha compartilhada continua funcionando como acesso de
  organizador durante a transição; gastos anteriores ficam com autoria "desconhecida" — e a UI deve
  dizer isso, não inventar um autor.
- **Recuperação de senha sem e-mail:** o organizador gera um novo link de convite. Simples e
  suficiente para o tamanho do grupo.

## Fora de escopo

- OAuth / login social.
- Segundo fator.
- Histórico completo de versões do gasto.
- Permissões finas por tela.
- Notificação por e-mail.

## Critérios de aceite

**CA-01** Dado um link de convite, quando o abro e escolho meu nome, então crio meu acesso e entro
como aquele participante.
**CA-02** Dado que um link de convite já foi usado, quando tento abri-lo de novo, então ele é
recusado.
**CA-03** Dado que estou logado como Ana, quando abro um gasto novo, então Ana vem pré-selecionada
como pagadora.
**CA-04** Quando alguém edita um gasto, então a tela passa a mostrar quem alterou e quando.
**CA-05** Quando o organizador revoga o acesso de Bruno, então Bruno não consegue mais entrar, mas
continua como participante com todos os seus gastos.
**CA-06** Dado um gasto criado antes da migração, então a autoria aparece como desconhecida.
