# 003 — Rateio e saldos

## Contexto

Esta é a spec que define a **matemática** do app. Tudo o que ela descreve mora em `src/domain/` como
funções puras, sem dependência de banco, de rede ou de React — porque é a parte que precisa estar
comprovadamente certa.

O problema central é aparentemente bobo e é onde quase todo app de divisão de contas erra:
**R$ 10,00 dividido entre 3 pessoas não dá um número exato.** R$ 3,33 três vezes são R$ 9,99. O
centavo que sobra precisa ir para alguém, de forma determinística, ou os saldos não fecham e o
acerto final fica devendo um centavo que ninguém entende.

## User stories

- Como participante, quero ver quanto eu já paguei e quanto eu devo, para saber se estou no positivo
  ou no negativo.
- Como organizador, quero que os números fechem exatamente, para ninguém questionar o resultado.
- Como participante, quero ver o total da viagem e a média por pessoa, para ter noção do custo.

## Requisitos funcionais

| ID | Requisito |
|---|---|
| RF-003-01 | A tela `/` exibe o total gasto na viagem. |
| RF-003-02 | A tela `/` exibe a média por participante (total ÷ número de participantes). |
| RF-003-03 | A tela `/` exibe, para cada participante, quanto pagou, quanto deve e o saldo. |
| RF-003-04 | Saldo positivo é exibido em verde ("a receber") e negativo em vermelho ("a pagar"). |
| RF-003-05 | A cota de cada participante em um gasto é o valor dividido igualmente entre os participantes do rateio daquele gasto. |
| RF-003-06 | O resto da divisão é distribuído em centavos, de forma determinística, entre os participantes do rateio. |
| RF-003-07 | A soma das cotas de um gasto é sempre exatamente igual ao valor do gasto. |
| RF-003-08 | A soma dos saldos de todos os participantes é sempre exatamente zero. |
| RF-003-09 | Participante sem nenhum gasto aparece com saldo zero, não é omitido. |
| RF-003-10 | Valores são exibidos no formato brasileiro: `R$ 1.234,56`. |

## Regras de negócio

### Cota e distribuição do resto (RF-003-05, RF-003-06, RF-003-07)

Para um gasto de `V` centavos rateado entre `n` participantes:

```
base  = V div n        (divisão inteira)
resto = V mod n        (0 ≤ resto < n)
```

Os **primeiros `resto` participantes**, ordenados por `id`, recebem `base + 1`; os demais recebem
`base`.

Ordenar por `id` (e não por nome, nem pela ordem em que vieram do banco) é o que torna a distribuição
**determinística**: o mesmo gasto sempre produz exatamente as mesmas cotas, em qualquer máquina, em
qualquer ordem de leitura. Sem isso, dois cálculos do mesmo dado poderiam divergir em um centavo.

Exemplo — R$ 10,00 entre Ana, Bruno e Carlos (`1000 = 333×3 + 1`):

| Participante | Cota |
|---|---|
| Ana | R$ 3,34 |
| Bruno | R$ 3,33 |
| Carlos | R$ 3,33 |
| **Total** | **R$ 10,00** ✓ |

O centavo extra fica sempre com a mesma pessoa em todos os gastos com resto — um viés de no máximo
alguns centavos ao longo da viagem, o que é irrelevante na prática e preferível à alternativa
(distribuição aleatória ou rotativa, que torna o resultado não reproduzível e impossível de conferir
manualmente).

### Saldo (RF-003-08)

```
pago(p)  = soma dos valores dos gastos em que p é o pagador
deve(p)  = soma das cotas de p em todos os gastos cujo rateio o inclui
saldo(p) = pago(p) − deve(p)
```

**Invariante:** `Σ saldo(p) = 0` para qualquer conjunto de gastos. Ela decorre de RF-003-07: cada
gasto contribui `+V` para o pagador e `−V` distribuído entre o rateio. Se essa soma não der zero, há
um bug — e é exatamente isso que o teste automatizado verifica.

### Média por participante (RF-003-02)

`total ÷ nº de participantes`, com divisão inteira simples. É um número **informativo**, exibido
como aproximação, e não participa de nenhum cálculo de saldo — por isso não precisa de distribuição
de resto. Com zero participantes, exibe R$ 0,00 em vez de dividir por zero.

### Formatação (RF-003-10)

`formatCents` usa `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`. Valores
negativos são exibidos como `-R$ 12,34`; nas telas, o sinal costuma ser substituído pelo rótulo
("a pagar") e pela cor.

## Fora de escopo

- Cálculo de quem transfere para quem — é a [spec 004](../004-acerto-de-contas/spec.md).
- Divisão por peso, cota ou valor exato — [fora de escopo da 002](../002-gastos/spec.md#fora-de-escopo).
- Conversão de moeda — [`backlog/009`](../backlog/009-multimoeda-e-cambio.md).
- Gráficos e recortes por categoria — [`backlog/012`](../backlog/012-categorias-e-graficos.md).

## Critérios de aceite

**CA-01 — Divisão exata**
Dado um gasto de R$ 90,00 entre 3 pessoas
Então cada uma deve R$ 30,00

**CA-02 — Divisão com resto**
Dado um gasto de R$ 10,00 entre 3 pessoas
Então as cotas são R$ 3,34 / R$ 3,33 / R$ 3,33
E somam exatamente R$ 10,00

**CA-03 — Resto de 2 centavos**
Dado um gasto de R$ 10,00 entre 4 pessoas (1000 = 250×4, resto 0)
E um gasto de R$ 10,01 entre 3 pessoas (1001 = 333×3 + 2)
Então no segundo as cotas são R$ 3,34 / R$ 3,34 / R$ 3,33

**CA-04 — Saldos fecham em zero**
Dado qualquer conjunto de gastos e participantes
Então a soma de todos os saldos é exatamente 0

**CA-05 — Pagador dentro do rateio**
Dado que Ana pagou R$ 90,00 dividido entre Ana, Bruno e Carlos
Então o saldo da Ana é +R$ 60,00
E o de Bruno e Carlos é −R$ 30,00 cada

**CA-06 — Pagador fora do rateio**
Dado que Ana pagou R$ 90,00 dividido entre Bruno e Carlos
Então o saldo da Ana é +R$ 90,00
E o de Bruno e Carlos é −R$ 45,00 cada

**CA-07 — Participante sem gastos**
Dado que Diego não pagou nada e não está em nenhum rateio
Então ele aparece na tela com saldo R$ 0,00

**CA-08 — Viagem vazia**
Dado que não há gastos
Então o total é R$ 0,00 e todos os saldos são R$ 0,00, sem erro de divisão por zero

**CA-09 — Determinismo**
Dado o mesmo conjunto de gastos, calculado duas vezes em ordens de leitura diferentes
Então as cotas produzidas são idênticas
