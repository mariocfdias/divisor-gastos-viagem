# 001 — Participantes

## Contexto

Antes de lançar qualquer gasto é preciso saber entre quem ele será dividido. Um participante aqui
não é uma conta de usuário: é apenas um nome dentro da viagem. Quem acessa o app já passou pela
senha do grupo ([005](../005-acesso-por-senha/spec.md)) e pode gerenciar a lista de todo mundo.

O cadastro precisa ser rápido — normalmente é feito uma vez, no início da viagem, com o grupo
inteiro em volta da mesa.

## User stories

- Como organizador da viagem, quero cadastrar as pessoas do grupo, para poder lançar gastos em nome
  delas.
- Como organizador, quero corrigir o nome de alguém que digitei errado, sem perder os gastos já
  lançados.
- Como organizador, quero remover alguém que desistiu da viagem, desde que isso não bagunce as
  contas já registradas.

## Requisitos funcionais

| ID | Requisito |
|---|---|
| RF-001-01 | A tela `/pessoas` lista todos os participantes da viagem em ordem alfabética. |
| RF-001-02 | É possível adicionar um participante informando apenas o nome. |
| RF-001-03 | É possível renomear um participante existente. |
| RF-001-04 | É possível remover um participante que não tenha nenhum vínculo com gastos. |
| RF-001-05 | O nome é normalizado ao salvar: espaços das pontas removidos e espaços internos repetidos colapsados em um. |
| RF-001-06 | Nomes duplicados na mesma viagem são rejeitados, com comparação **insensível a maiúsculas** ("Ana" e "ana" são a mesma pessoa). |
| RF-001-07 | Tentar remover um participante vinculado a gastos falha com mensagem explicando o vínculo. |
| RF-001-08 | Cada participante da lista exibe quanto já pagou no total. |
| RF-001-09 | Com a lista vazia, a tela mostra um estado inicial convidando a cadastrar a primeira pessoa. |

## Regras de negócio

**Nome**
- Obrigatório. Entre 1 e 60 caracteres depois de normalizado.
- Normalização (RF-001-05): `"  Ana   Maria  "` → `"Ana Maria"`.
- Unicidade por viagem, case-insensitive (RF-001-06). A comparação usa o nome normalizado.
- Renomear para um nome que já existe em outro participante é rejeitado pela mesma regra.

**Remoção (RF-001-04, RF-001-07)**

Um participante está vinculado quando é o **pagador** de algum gasto, aparece no **rateio** de algum
gasto, ou está em um **pagamento registrado** no acerto
([spec 013](../013-registro-de-acertos-pagos/spec.md)). Nesses casos a remoção é recusada com HTTP
409 e uma mensagem que diz qual é o vínculo:

> "Não é possível remover Ana: pagou 3 gastos e participa do rateio de 5 gastos. Exclua ou edite
> esses registros primeiro."

A frase evita particípio com gênero ("removida"/"removido"): o app só conhece o nome da pessoa, não
seu gênero, e errar isso em toda mensagem de erro é um defeito, não um detalhe.

**Por que não remover em cascata:** apagar a pessoa junto com os gastos dela destruiria o histórico
financeiro e alteraria silenciosamente o saldo de todo mundo. Uma remoção que muda quanto os outros
devem, sem avisar, é pior do que uma remoção recusada. A recusa é intencional e a mensagem existe
para dizer ao usuário o que fazer em seguida.

**Caso-limite:** remover o único participante da viagem é permitido, desde que ele não tenha gastos.

## Fora de escopo

- Contas de usuário, login individual e permissões — a senha é do grupo inteiro ([005](../005-acesso-por-senha/spec.md)); login por pessoa está em [`backlog/014`](../backlog/014-login-por-pessoa.md).
- Foto, e-mail, telefone ou chave PIX do participante.
- Participantes compartilhados entre várias viagens — depende de [`backlog/007`](../backlog/007-multiplas-viagens.md).
- Arquivar participante (alternativa não-destrutiva à remoção) — avaliado junto com [`backlog/007`](../backlog/007-multiplas-viagens.md).

## Critérios de aceite

**CA-01 — Cadastro**
Dado que a viagem não tem participantes
Quando eu cadastro "Ana"
Então "Ana" aparece na lista com total pago de R$ 0,00

**CA-02 — Normalização**
Dado o campo de nome preenchido com `"  Ana   Maria  "`
Quando eu salvo
Então o participante é gravado como `"Ana Maria"`

**CA-03 — Duplicidade insensível a maiúsculas**
Dado que já existe "Ana"
Quando eu tento cadastrar "ana"
Então o cadastro é recusado com a mensagem de nome já existente
E continua havendo apenas um participante na lista

**CA-04 — Remoção permitida**
Dado que "Bruno" existe e não está em nenhum gasto
Quando eu removo "Bruno"
Então ele desaparece da lista

**CA-05 — Remoção bloqueada**
Dado que "Ana" pagou um gasto
Quando eu tento removê-la
Então recebo erro 409 com a mensagem explicando o vínculo
E "Ana" continua na lista com o gasto intacto

**CA-06 — Renomear preserva histórico**
Dado que "Ana" pagou um gasto de R$ 100,00
Quando eu renomeio "Ana" para "Ana Paula"
Então o gasto continua vinculado a ela e o saldo não muda

**CA-07 — Total pago**
Dado que "Ana" pagou gastos de R$ 100,00 e R$ 50,00
Quando eu abro `/pessoas`
Então a linha da Ana mostra R$ 150,00
