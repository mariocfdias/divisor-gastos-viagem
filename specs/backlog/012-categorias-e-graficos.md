# 012 — Categorias e gráficos

> **Status:** backlog · **Depende de:** nada · **Custo estimado:** baixo (categorias) a médio
> (gráficos)

## Contexto

"Quanto a gente torrou em restaurante?" é a pergunta que sempre aparece no meio da viagem, e hoje o
app não responde — a lista é cronológica, sem nenhum recorte.

Categoria é um campo simples com efeito grande: além do gráfico, permite comparar viagens e planejar
a próxima.

## User stories

- Como participante, quero categorizar o gasto em um toque, sem digitar.
- Como participante, quero ver quanto foi para cada categoria.
- Como organizador, quero saber quem mais gastou e em quê.

## Requisitos funcionais

| ID | Requisito |
|---|---|
| RF-012-01 | Cada gasto tem uma categoria, escolhida entre um conjunto fixo com ícone. |
| RF-012-02 | Categorias iniciais: alimentação, transporte, hospedagem, mercado, passeio, compras, saúde e outros. |
| RF-012-03 | A categoria é opcional; sem escolha, o gasto entra em "outros". |
| RF-012-04 | A escolha é feita por chips com ícone, sem abrir menu. |
| RF-012-05 | O app sugere a categoria mais usada como pré-seleção. |
| RF-012-06 | Uma tela mostra o total por categoria, com gráfico de rosca e percentuais. |
| RF-012-07 | A mesma tela mostra o total por pessoa, em barras. |
| RF-012-08 | A lista de gastos pode ser filtrada por categoria. |
| RF-012-09 | Cada item da lista exibe o ícone da categoria. |
| RF-012-10 | A tela mostra a evolução do gasto acumulado ao longo dos dias. |

## Regras de negócio

- **Categorias fixas, não editáveis** na primeira versão. Categoria livre vira bagunça ("comida",
  "Comida", "alimentaçao") e exige tela de gerenciamento — o conjunto de RF-012-02 cobre uma viagem
  típica inteira.
- **Ícone antes do texto:** no celular, reconhecer um ícone é mais rápido que ler; a escolha precisa
  caber em um toque (RF-012-04).
- **Gráficos com paleta acessível:** distinguíveis em escala de cinza e por daltônicos; nunca usar
  só a cor para transmitir a informação — sempre com rótulo e valor.
- **Percentuais somam 100%** com ajuste do arredondamento na maior fatia, mesmo problema de resto da
  [003](../003-rateio-e-saldos/spec.md).
- **Sem dados, sem gráfico:** exibir estado vazio explicativo, não um gráfico em branco.
- **Biblioteca de gráfico carregada sob demanda**, para não pesar o carregamento inicial no 3G.
- Migração: gastos existentes entram como "outros".

## Fora de escopo

- Categorias personalizadas pelo usuário.
- Subcategorias.
- Orçamento por categoria com alerta de estouro (boa candidata a spec própria).
- Categorização automática por descrição.

## Critérios de aceite

**CA-01** Quando lanço um gasto sem escolher categoria, então ele fica em "outros".
**CA-02** Dado gastos em 3 categorias, quando abro a tela de resumo, então vejo a rosca com as 3 e
percentuais somando 100%.
**CA-03** Quando filtro por "alimentação", então a lista mostra apenas esses gastos.
**CA-04** Dado que ainda não há gastos, então vejo um estado vazio, não um gráfico quebrado.
**CA-05** Dado que "alimentação" é a categoria mais usada, quando abro um novo gasto, então ela vem
pré-selecionada.
