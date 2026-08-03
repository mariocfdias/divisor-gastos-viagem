# 002 — Gastos

## Contexto

O coração do app. Um gasto é lançado no momento em que acontece — em pé na fila do restaurante, com
uma mão só, no celular. Cada segundo a mais no formulário é uma chance de a pessoa desistir e o
gasto nunca ser registrado.

Daí duas decisões de design: **tudo tem padrão sensato** (data/hora = agora, rateio = todo mundo) e
**o formulário cabe em uma tela** sem rolagem no que é essencial.

## User stories

- Como participante, quero lançar um gasto em poucos toques, para não deixar de registrar por
  preguiça.
- Como participante, quero marcar quem entrou nesse gasto específico, porque nem todo mundo comeu a
  sobremesa.
- Como participante, quero registrar um gasto de ontem que esqueci, corrigindo a data.
- Como participante, quero corrigir ou apagar um gasto lançado errado.

## Requisitos funcionais

| ID | Requisito |
|---|---|
| RF-002-01 | O formulário de gasto tem os campos: descrição, valor, quem pagou, tipo de pagamento, data/hora e participantes do rateio. |
| RF-002-02 | A data/hora vem preenchida com o **momento atual** ao abrir o formulário de novo gasto. |
| RF-002-03 | A data/hora é editável, permitindo lançar um gasto passado. |
| RF-002-04 | Todos os participantes vêm marcados no rateio por padrão. |
| RF-002-05 | É possível desmarcar participantes do rateio de um gasto específico. |
| RF-002-06 | O formulário oferece atalhos "Todos" e "Ninguém" para o rateio. |
| RF-002-07 | O tipo de pagamento é escolhido entre: dinheiro, PIX, crédito, débito, transferência e outro. |
| RF-002-08 | O campo de valor abre o teclado numérico no celular e aceita o formato brasileiro (`1.234,56`). |
| RF-002-09 | A tela `/gastos` lista os gastos do mais recente para o mais antigo, agrupados por dia. |
| RF-002-10 | Cada item da lista mostra descrição, valor, quem pagou, tipo de pagamento e quantas pessoas dividiram. |
| RF-002-11 | Tocar em um gasto abre a tela de edição com os dados preenchidos. |
| RF-002-12 | É possível excluir um gasto, com confirmação antes. |
| RF-002-13 | Cada cabeçalho de dia mostra o total gasto naquele dia. |
| RF-002-14 | Com a lista vazia, a tela mostra um estado inicial convidando a lançar o primeiro gasto. |
| RF-002-15 | Não é possível abrir o formulário de gasto sem haver ao menos um participante cadastrado; a tela direciona para `/pessoas`. |

## Regras de negócio

**Descrição** — obrigatória, 1 a 120 caracteres, normalizada como em [RF-001-05](../001-participantes/spec.md).

**Valor**
- Obrigatório, estritamente **maior que zero**. Gasto de R$ 0,00 não é gasto.
- Aceito em formato brasileiro: `1.234,56`, `1234,56`, `1234.56` e `1234` são todos válidos.
- Persistido em centavos inteiros (ver [ADR-001](../000-visao-geral.md#adr-001--dinheiro-em-centavos-inteiros)).
- Máximo de R$ 10.000.000,00 — barreira contra erro de digitação, não contra uso legítimo.

**Quem pagou** — obrigatório, exatamente um participante, que precisa existir na viagem. **Não**
precisa estar no rateio: quem paga uma conta da qual não participou (o motorista que abastece mas
não vai ao jantar) fica com saldo positivo, e isso é correto.

**Tipo de pagamento** — obrigatório, um dos seis valores de RF-002-07. Serve para conferência
posterior com a fatura do cartão, e por isso é registrado mesmo sem afetar o cálculo.

**Data/hora**
- Obrigatória, persistida em ISO-8601.
- Padrão: agora (RF-002-02).
- Datas futuras são aceitas — alguém pode lançar uma reserva já paga. Sem validação artificial.

**Rateio**
- Precisa de **ao menos um** participante. Um gasto sem rateio não teria como ser dividido e ficaria
  invisível no saldo — é rejeitado (o atalho "Ninguém" de RF-002-06 existe para desmarcar tudo antes
  de escolher poucos, não para salvar vazio).
- Todos os participantes do rateio precisam existir na viagem.
- Duplicatas na lista são ignoradas: o rateio é um conjunto.

**Exclusão** — remove o gasto e seu rateio. Diferente da remoção de participante, aqui a cascata é
correta: o rateio não existe sem o gasto e não carrega informação própria.

**Edição** — o rateio enviado **substitui** o anterior por inteiro, não faz merge. Isso mantém a
operação idempotente e evita estado ambíguo quando duas pessoas editam o mesmo gasto.

## Fora de escopo

- Divisão por cotas/pesos ou por valores exatos por pessoa — o MVP divide **igualmente entre os
  selecionados**. Se surgir demanda real, vira spec própria.
- Categorias de gasto — [`backlog/012`](../backlog/012-categorias-e-graficos.md).
- Foto do comprovante — [`backlog/010`](../backlog/010-anexo-de-recibos.md).
- Moeda diferente da viagem — [`backlog/009`](../backlog/009-multimoeda-e-cambio.md).
- Gasto recorrente ou parcelado.
- Histórico de quem editou o quê — impossível com senha compartilhada ([ADR-004](../000-visao-geral.md#adr-004--senha-única-compartilhada-não-contas-de-usuário)).

## Critérios de aceite

**CA-01 — Padrões do formulário**
Dado que existem 3 participantes
Quando eu abro `/gastos/novo`
Então a data/hora está preenchida com o momento atual
E os 3 participantes estão marcados no rateio

**CA-02 — Lançamento simples**
Dado o formulário aberto
Quando preencho "Jantar", 120,00, pagador Ana, PIX e salvo
Então o gasto aparece no topo da lista, no grupo do dia de hoje

**CA-03 — Rateio parcial**
Dado um gasto de R$ 90,00 entre 3 participantes
Quando desmarco Carlos do rateio e salvo
Então o gasto fica dividido entre 2 pessoas (R$ 45,00 cada)
E Carlos não deve nada desse gasto

**CA-04 — Rateio vazio é rejeitado**
Dado o formulário preenchido
Quando desmarco todos os participantes do rateio e tento salvar
Então recebo erro de validação
E o gasto não é criado

**CA-05 — Valor zero é rejeitado**
Quando informo valor 0,00 e tento salvar
Então recebo erro de validação informando que o valor deve ser maior que zero

**CA-06 — Formato brasileiro**
Quando informo `1.234,56` no campo de valor
Então o gasto é gravado com 123456 centavos

**CA-07 — Pagador fora do rateio**
Dado que Ana pagou R$ 100,00 de um gasto cujo rateio é apenas Bruno e Carlos
Quando salvo
Então o gasto é aceito
E Ana fica com saldo a receber de R$ 100,00

**CA-08 — Agrupamento por dia**
Dado dois gastos de hoje e um de ontem
Quando abro `/gastos`
Então vejo dois grupos, hoje primeiro
E o cabeçalho de hoje mostra a soma dos dois gastos

**CA-09 — Edição substitui o rateio**
Dado um gasto dividido entre Ana, Bruno e Carlos
Quando edito deixando apenas Ana marcada e salvo
Então o rateio passa a ter exatamente uma pessoa

**CA-10 — Exclusão**
Dado um gasto existente
Quando excluo e confirmo
Então ele some da lista e deixa de afetar os saldos

**CA-11 — Sem participantes**
Dado que a viagem não tem nenhum participante
Quando tento abrir `/gastos/novo`
Então sou avisado e direcionado para cadastrar pessoas primeiro
