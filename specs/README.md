# Specs — como este projeto é desenvolvido

Este projeto usa **spec-based development**: nenhuma feature é implementada antes de existir uma
spec aprovada descrevendo o comportamento esperado. A spec é a fonte da verdade; o código é a
consequência dela.

## Por que

Divisão de despesas parece trivial até você encontrar os casos reais: R$ 10,00 entre 3 pessoas não
divide exato, uma pessoa entrou no rolê só no jantar, alguém pagou e depois saiu do grupo. Escrever
o comportamento esperado antes força essas perguntas a aparecerem enquanto ainda são baratas de
responder.

## Estrutura

```
specs/
  README.md                # este arquivo
  000-visao-geral.md       # arquitetura, glossário, modelo de dados e decisões (ADRs)
  NNN-slug/spec.md         # specs implementadas (MVP)
  backlog/NNN-slug.md      # features especificadas mas ainda não implementadas
```

Specs do MVP ganham um diretório próprio (podem acumular anexos: diagramas, exemplos, notas de
revisão). Specs de backlog são um arquivo só até serem promovidas.

## Numeração

Sequencial e **imutável**: uma vez atribuído, o número nunca é reciclado, mesmo que a spec seja
abandonada. Isso mantém os IDs de requisito estáveis ao longo do tempo.

## Template

Toda spec tem estas seções, nesta ordem:

| Seção | Conteúdo |
|---|---|
| **Contexto** | Por que essa feature existe. Qual problema real ela resolve. |
| **User stories** | `Como <papel>, quero <ação>, para <benefício>`. |
| **Requisitos funcionais** | Lista de `RF-NNN-XX`, cada um **testável** e com um único comportamento. |
| **Regras de negócio** | Invariantes, validações, casos-limite e o que acontece quando dão errado. |
| **Fora de escopo** | O que essa spec deliberadamente **não** faz (e para qual spec isso foi empurrado). |
| **Critérios de aceite** | `Dado / Quando / Então` — o que precisa passar para a spec estar pronta. |

## Regras de escrita

1. **Requisito funcional é testável.** "A tela deve ser rápida" não é um RF. "A lista de gastos
   carrega em uma única requisição" é.
2. **Um RF, um comportamento.** Se o texto tem um "e também", provavelmente são dois RFs.
3. **Casos-limite são obrigatórios**, não um apêndice. Divisão com resto, lista vazia, valor zero,
   nome duplicado, remoção de item referenciado.
4. **Fora de escopo é tão importante quanto o escopo.** É o que impede a feature de crescer sem
   controle durante a implementação.
5. **Limitações conhecidas ficam escritas.** Se a proteção é fraca ou a sincronização não é tempo
   real, a spec diz isso com todas as letras. Spec que esconde limitação é propaganda.

## Rastreabilidade

Os IDs de requisito aparecem nos nomes dos testes automatizados:

```ts
it('RF-003-04: distribui o resto da divisão sem perder centavos', () => { … })
```

Assim dá para partir de um requisito e achar o teste que o cobre — e o contrário: ao ler um teste
falhando, saber qual regra de negócio foi quebrada.

## Ciclo de vida

```
ideia → spec em backlog/ → aprovada → promovida para NNN-slug/spec.md → implementada → testes verdes
```

Mudou o comportamento? **Edita-se a spec junto com o código, no mesmo commit.** Spec desatualizada é
pior que spec inexistente, porque mente com autoridade.
