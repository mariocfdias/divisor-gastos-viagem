# 004 — Acerto de contas

## Contexto

É a tela que justifica o app existir. Todo o resto — cadastrar gente, lançar gasto, calcular saldo —
serve para responder uma única pergunta no fim da viagem: **quem paga quanto para quem?**

Saber que "Ana tem +R$ 240,00 a receber" não é uma resposta acionável. A resposta acionável é
"Bruno transfere R$ 140,00 para Ana; Carlos transfere R$ 100,00 para Ana" — algo que se executa no
app do banco em dois minutos.

E aqui o número de transferências importa de verdade: com 6 pessoas, o jeito ingênuo (cada devedor
paga um pouco para cada credor) pode gerar 9 PIX. O jeito certo gera no máximo 5. Menos
transferências significa menos gente esquecendo de pagar.

## User stories

- Como participante, quero ver exatamente quanto transferir e para quem, para quitar minha parte sem
  precisar interpretar planilha.
- Como organizador, quero o menor número possível de transferências, porque cada uma é uma chance de
  alguém esquecer.
- Como participante, quero saber quando já está tudo quitado.

## Requisitos funcionais

| ID | Requisito |
|---|---|
| RF-004-01 | A tela `/acerto` lista as transferências necessárias para zerar todos os saldos. |
| RF-004-02 | Cada transferência é exibida como "«devedor» paga «valor» para «credor»". |
| RF-004-03 | O número de transferências geradas é no máximo `n − 1`, sendo `n` o número de participantes com saldo diferente de zero. |
| RF-004-04 | Aplicar todas as transferências zera o saldo de todos os participantes. |
| RF-004-05 | Nenhuma transferência tem valor zero ou negativo. |
| RF-004-06 | Quando todos os saldos já são zero, a tela mostra "tudo certo, ninguém deve nada". |
| RF-004-07 | Nenhuma transferência tem a mesma pessoa como pagadora e recebedora. |
| RF-004-08 | A lista é determinística: os mesmos saldos produzem sempre as mesmas transferências. |
| RF-004-09 | A tela exibe o total a ser transferido. |

## Regras de negócio

### Algoritmo (RF-004-03)

Guloso, sobre os saldos calculados pela [spec 003](../003-rateio-e-saldos/spec.md):

1. Separe os participantes em **credores** (saldo > 0) e **devedores** (saldo < 0). Saldo zero sai
   de cena.
2. Ordene os dois grupos por valor absoluto **decrescente**; empates são desempatados por `id`, para
   garantir o determinismo de RF-004-08.
3. Enquanto houver devedor e credor: pegue o maior de cada, transfira
   `min(dívida, crédito)`, abata dos dois e descarte quem chegou a zero.

**Por que no máximo `n − 1` transferências:** cada iteração zera pelo menos um participante (o menor
dos dois valores é integralmente quitado). Com `n` participantes, no máximo `n − 1` iterações são
necessárias — a última zera dois de uma vez, já que a soma total é zero
([RF-003-08](../003-rateio-e-saldos/spec.md)).

**Honestidade sobre otimalidade:** o guloso não garante o mínimo *absoluto* de transferências — esse
problema é NP-difícil no caso geral. Ele garante o limite `n − 1` e, na prática, encontra o ótimo em
praticamente todos os cenários de viagem real. Para grupos de 3 a 15 pessoas, a diferença é
irrelevante e não justifica um algoritmo exponencial.

**Por que casar o maior com o maior:** quita as maiores dívidas primeiro, o que tende a eliminar
participantes mais rápido e a evitar uma cauda de transferências de poucos reais.

### Exemplo

Saldos: Ana +240,00 · Bruno −140,00 · Carlos −100,00

| Passo | Ação | Restante |
|---|---|---|
| 1 | Bruno (−140) → Ana (+240): R$ 140,00 | Ana +100, Carlos −100 |
| 2 | Carlos (−100) → Ana (+100): R$ 100,00 | tudo zero |

2 transferências para 3 participantes — dentro do limite `n − 1 = 2`. ✓

### Casos-limite

| Situação | Comportamento |
|---|---|
| Nenhum participante | Lista vazia + mensagem de RF-004-06 |
| Todos com saldo zero | Lista vazia + mensagem de RF-004-06 |
| Um credor, um devedor | Uma transferência |
| Um credor, muitos devedores | Uma transferência por devedor |
| Saldos com centavo de resto | Fecha exato — as cotas já foram ajustadas na [003](../003-rateio-e-saldos/spec.md) |

Como os saldos são inteiros de centavos e somam zero, o algoritmo **sempre** termina com todo mundo
zerado. Não existe caso de "sobrou um centavo" — ele foi resolvido lá atrás, na distribuição do
resto.

## Fora de escopo

- Marcar uma transferência como já paga — implementado na
  [spec 013](../013-registro-de-acertos-pagos/spec.md).
- Gerar link de pagamento, QR Code PIX ou copia-e-cola — depende de guardar chave PIX do
  participante, hoje [fora de escopo da 001](../001-participantes/spec.md#fora-de-escopo).
- Preferências de acerto ("prefiro pagar a Ana") ou restrições entre pessoas.
- Acerto parcial no meio da viagem — coberto pela
  [spec 013](../013-registro-de-acertos-pagos/spec.md).
- Compartilhar o resultado por WhatsApp — relacionado a [`backlog/011`](../backlog/011-export-csv-pdf.md).

## Critérios de aceite

**CA-01 — Caso simples**
Dados os saldos Ana +240,00 / Bruno −140,00 / Carlos −100,00
Então são geradas 2 transferências: Bruno → Ana R$ 140,00 e Carlos → Ana R$ 100,00

**CA-02 — Limite de transferências**
Dado qualquer conjunto de `n` participantes com saldo não-zero
Então o número de transferências é ≤ `n − 1`

**CA-03 — Zera tudo**
Dado qualquer conjunto de saldos que some zero
Quando as transferências geradas são aplicadas
Então todos os saldos ficam exatamente zero

**CA-04 — Sem transferência inútil**
Então nenhuma transferência tem valor ≤ 0
E nenhuma tem a mesma pessoa nas duas pontas

**CA-05 — Tudo quitado**
Dado que todos os saldos são zero
Quando abro `/acerto`
Então vejo a mensagem de que ninguém deve nada, sem nenhuma transferência listada

**CA-06 — Determinismo**
Dados os mesmos saldos, calculados duas vezes em ordens diferentes
Então a lista de transferências é idêntica

**CA-07 — Divisão com resto**
Dado um gasto de R$ 10,00 pago por Ana e dividido entre Ana, Bruno e Carlos
Então o acerto fecha exatamente, sem centavo sobrando
