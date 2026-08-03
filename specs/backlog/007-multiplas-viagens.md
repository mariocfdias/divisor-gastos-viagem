# 007 — Múltiplas viagens

> **Status:** backlog · **Depende de:** nada · **Custo estimado:** médio

## Contexto

O MVP opera sobre uma viagem só, criada automaticamente. Na segunda viagem do grupo, a lista de
gastos da primeira ainda está lá, misturando tudo — e a única saída seria apagar o histórico.

A boa notícia: o modelo de dados já nasceu com `trip_id` em todas as tabelas
([ADR-005](../000-visao-geral.md#adr-005--uma-viagem-no-mvp-trip_id-no-schema-desde-o-início)). Esta
feature é quase inteiramente UI e navegação, sem migração destrutiva.

## User stories

- Como organizador, quero criar uma nova viagem sem apagar a anterior.
- Como participante, quero abrir uma viagem passada para consultar quanto gastamos.
- Como organizador, quero encerrar uma viagem quitada para ela sair do caminho.

## Requisitos funcionais

| ID | Requisito |
|---|---|
| RF-007-01 | Uma tela lista todas as viagens, com nome, período e total. |
| RF-007-02 | É possível criar uma viagem informando nome e moeda. |
| RF-007-03 | A viagem ativa é lembrada entre sessões, por device. |
| RF-007-04 | Um seletor no topo permite trocar de viagem rapidamente. |
| RF-007-05 | Todas as telas passam a operar sobre a viagem ativa. |
| RF-007-06 | É possível renomear e arquivar uma viagem. |
| RF-007-07 | Viagens arquivadas ficam ocultas por padrão, com opção de exibir. |
| RF-007-08 | É possível copiar a lista de participantes de uma viagem anterior. |
| RF-007-09 | Excluir uma viagem exige confirmação por digitação do nome. |

## Regras de negócio

- Participantes continuam **por viagem**, não globais: a mesma pessoa em duas viagens são dois
  registros. Simplifica a exclusão e evita o problema de "renomear em uma afeta a outra". RF-007-08
  cobre a conveniência sem criar acoplamento.
- A viagem ativa é preferência de UI (`localStorage`), não estado de servidor — cada pessoa pode
  estar olhando uma viagem diferente.
- Excluir viagem apaga gastos e participantes em cascata; é por isso que exige confirmação forte.
- Migração: a viagem padrão do MVP vira a primeira da lista, sem alteração de dados.

## Fora de escopo

- Compartilhar viagens com grupos diferentes (a senha é única para o app) — depende de
  [014](014-login-por-pessoa.md).
- Mover um gasto de uma viagem para outra.

## Critérios de aceite

**CA-01** Dado que existem 2 viagens, quando troco pelo seletor, então gastos, saldos e acerto
refletem apenas a viagem escolhida.
**CA-02** Dado que criei uma viagem nova, então ela começa vazia e a anterior segue intacta.
**CA-03** Dado que escolhi uma viagem, quando fecho e reabro o app, então continuo nela.
**CA-04** Quando crio uma viagem copiando participantes de outra, então os nomes são replicados como
registros novos, sem gastos.
