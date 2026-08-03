# 013 — Registrar acertos já pagos

> **Status:** implementada · **Depende de:** [004](../004-acerto-de-contas/spec.md)

## Contexto

A tela de acerto diz quem deve pagar o quê — mas não tem memória. Assim que o Bruno faz o PIX para a
Ana, o app continua dizendo que ele deve, e não há como marcar que foi pago. O grupo volta para o
WhatsApp para controlar quem já acertou, que é exatamente o problema que o app veio resolver.

Também cobre o acerto **no meio da viagem**: alguém adianta dinheiro, alguém quita antes de ir
embora.

É a feature que fecha o ciclo do produto — por isso a prioridade alta.

## User stories

- Como participante, quero marcar que já paguei minha parte, para o app parar de me cobrar.
- Como organizador, quero ver quem já acertou e quem falta.
- Como participante, quero desfazer um acerto marcado por engano.

## Requisitos funcionais

| ID | Requisito |
|---|---|
| RF-013-01 | Cada transferência sugerida pode ser marcada como paga. |
| RF-013-02 | Marcar como paga registra um **pagamento** entre duas pessoas, com valor e data/hora. |
| RF-013-03 | Pagamentos registrados entram no cálculo dos saldos. |
| RF-013-04 | O acerto passa a sugerir apenas o que ainda falta. |
| RF-013-05 | É possível registrar um pagamento avulso, fora das sugestões, com valor livre. |
| RF-013-06 | Uma tela lista os pagamentos registrados, do mais recente ao mais antigo. |
| RF-013-07 | É possível excluir um pagamento registrado, revertendo o efeito no saldo. |
| RF-013-08 | A tela mostra o progresso do acerto ("R$ 240,00 de R$ 380,00 quitados"). |
| RF-013-09 | Quando tudo está quitado, a tela exibe uma confirmação clara. |

## Regras de negócio

- **Pagamento é uma entidade própria**, não uma flag na transferência:
  `settlements(id, trip_id, from_participant_id, to_participant_id, amount_cents, paid_at, note)`.
  A transferência sugerida é um cálculo derivado dos saldos e muda toda vez que um gasto é lançado —
  não existe estavelmente para carregar uma flag. Só o pagamento é fato registrado.
- **Efeito no saldo:**
  `saldo(p) = pago(p) − deve(p) + pagamentos_feitos(p) − pagamentos_recebidos(p)`.
  Quem paga sobe o saldo (quitou dívida); quem recebe desce. A invariante
  [RF-003-08](../003-rateio-e-saldos/spec.md) continua valendo: todo pagamento move a mesma quantia
  entre duas pessoas, somando zero.
- **Sem trava de valor:** é permitido registrar pagamento diferente do sugerido, inclusive maior — a
  vida real tem "arredonda pra R$ 150 e esquece". Saldo positivo por pagamento a mais é tratado
  normalmente pelo acerto, que passa a sugerir o caminho inverso.
- **Valor > 0** e pagador ≠ recebedor.
- **Sem confirmação da outra parte:** quem marca é quem está com o app na mão. Confirmação
  bilateral exigiria identidade individual ([014](../backlog/014-login-por-pessoa.md)) e travaria o
  fluxo. Limitação assumida: alguém pode marcar errado — RF-013-07 é o conserto.
- **Lançar um gasto depois de tudo quitado** simplesmente reabre o acerto, com as novas
  transferências considerando os pagamentos já feitos.
- **Marcar como pago usa o valor exato da sugestão**, em um toque. Valores diferentes entram pelo
  pagamento avulso (RF-013-05), que aceita valor livre. Separar os dois evita transformar a ação mais
  comum — "paguei o que o app mandou" — num formulário.
- **Progresso (RF-013-08)** = `quitado ÷ (quitado + restante)`, onde `restante` é o total das
  transferências ainda sugeridas. O denominador **não** é constante: lançar um gasto novo aumenta o
  que falta, e o progresso recua. Isso é correto — o acerto realmente ficou mais longe.
- **Pagamento registrado vincula a pessoa:** quem aparece em um pagamento não pode ser removido da
  viagem, pela mesma razão dos gastos ([RF-001-07](../001-participantes/spec.md)).

## Fora de escopo

- Integração com PIX / confirmação bancária automática.
- Confirmação pela outra parte.
- Lembrete automático de cobrança.
- Fechamento definitivo da viagem (bloquear novos lançamentos).

## Critérios de aceite

**CA-01** Dada a sugestão "Bruno paga R$ 140,00 para Ana", quando marco como paga, então o saldo de
Bruno sobe R$ 140,00 e o de Ana desce R$ 140,00.
**CA-02** Dado esse pagamento registrado, então o acerto deixa de sugerir aquela transferência.
**CA-03** Quando registro um pagamento avulso de R$ 50,00 de Carlos para Ana, então os saldos
refletem o valor imediatamente.
**CA-04** Quando excluo um pagamento registrado, então os saldos voltam ao que eram.
**CA-05** Dado que todos os saldos estão zerados por pagamentos, então a tela mostra a confirmação de
acerto concluído.
**CA-06** Dado que tudo estava quitado, quando lanço um gasto novo, então o acerto reabre com as
transferências que faltam.
**CA-07** Dado qualquer conjunto de gastos e pagamentos, então a soma de todos os saldos continua
exatamente zero.
