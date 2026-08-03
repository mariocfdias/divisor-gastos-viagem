# 009 — Multimoeda e câmbio

> **Status:** backlog · **Depende de:** nada · **Custo estimado:** médio-alto (a matemática fica bem
> mais delicada)

## Contexto

Em viagem internacional, os gastos acontecem em euro, dólar ou peso — mas o acerto entre brasileiros
acontece em real. Hoje o app tem uma moeda só, então ou se lança o valor convertido de cabeça (com
erro e retrabalho), ou se perde o valor original.

O ponto sutil: **a taxa de câmbio varia ao longo da viagem**. Um jantar de €50 na primeira semana
não custou o mesmo que um de €50 na última. Converter tudo por uma taxa única no fim distorce quem
gastou o quê.

## User stories

- Como participante, quero registrar o gasto na moeda em que ele aconteceu.
- Como participante, quero que a conversão use a taxa daquele momento, não a de hoje.
- Como participante, quero ver os saldos e o acerto na minha moeda.

## Requisitos funcionais

| ID | Requisito |
|---|---|
| RF-009-01 | A viagem tem uma **moeda base**, na qual saldos e acerto são apresentados. |
| RF-009-02 | Cada gasto pode ser lançado em uma moeda diferente da base. |
| RF-009-03 | Gasto em outra moeda exige uma taxa de câmbio, que fica gravada **no gasto**. |
| RF-009-04 | A taxa vem pré-preenchida com a última usada para aquele par de moedas. |
| RF-009-05 | O gasto guarda valor original, moeda original, taxa e valor convertido na base. |
| RF-009-06 | A lista mostra o valor original, com o convertido como informação secundária. |
| RF-009-07 | Saldos e acerto usam exclusivamente os valores convertidos. |
| RF-009-08 | O resumo mostra o total por moeda além do total na base. |
| RF-009-09 | Alterar a taxa de um gasto recalcula apenas aquele gasto. |

## Regras de negócio

- **A taxa é congelada no gasto** (RF-009-03). É o requisito central: recalcular retroativamente
  mudaria saldos já acertados, e o valor histórico deixaria de ser auditável.
- **Conversão em inteiros, arredondada uma única vez:**
  `convertido_cents = round(original_cents × taxa)`, com arredondamento *half-up*. Feita no momento
  do lançamento e persistida — nunca recalculada na leitura, para que a soma dos saldos continue
  fechando em zero exato ([RF-003-08](../003-rateio-e-saldos/spec.md)).
- **O rateio opera sobre o valor convertido**, com a mesma distribuição de resto da
  [003](../003-rateio-e-saldos/spec.md).
- **Taxa entrada manualmente** na primeira versão: buscar cotação de API traz dependência externa,
  chave, custo e falha offline. RF-009-04 resolve 90% da fricção sem nada disso.
- Moedas suportadas: lista fixa com as comuns (BRL, USD, EUR, GBP, ARS, CLP, UYU, JPY), com símbolo
  e número de casas decimais — **JPY não tem centavos**, e assumir 2 casas para toda moeda é um bug
  esperando acontecer.
- Migração: gastos existentes recebem a moeda base e taxa 1.

## Fora de escopo

- Cotação automática por API (candidata a evolução posterior).
- IOF, spread de cartão e tarifa de saque.
- Moeda diferente por participante.

## Critérios de aceite

**CA-01** Dada a base BRL, quando lanço €50,00 com taxa 6,20, então o gasto grava R$ 310,00 como
valor convertido.
**CA-02** Dado esse gasto, quando a cotação do dia muda, então o valor convertido não muda.
**CA-03** Dado um gasto em EUR e outro em BRL, então o acerto é apresentado apenas em BRL.
**CA-04** Quando lanço um gasto em JPY, então o campo de valor não aceita centavos.
**CA-05** Dado que já lancei um gasto em EUR com taxa 6,20, quando lanço outro em EUR, então a taxa
vem pré-preenchida com 6,20.
**CA-06** Dado qualquer conjunto de gastos em moedas diferentes, então a soma dos saldos na base é
exatamente zero.
