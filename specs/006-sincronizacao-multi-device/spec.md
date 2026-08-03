# 006 — Sincronização multi-device

## Contexto

O requisito que definiu a arquitetura inteira: **os dados não podem ficar presos a um device**.
Cinco pessoas, cinco celulares, todos lançando gasto ao mesmo tempo — e todos precisam ver a mesma
lista.

Como o estado mora no servidor ([ADR-002](../000-visao-geral.md#adr-002--servidor-obrigatório-github-pages-descartado)),
isso já está resolvido no armazenamento. O que esta spec define é o **frescor**: de quanto em quanto
tempo cada celular descobre o que os outros lançaram.

A decisão é **polling leve**, não tempo real. Numa viagem, um gasto é lançado a cada muitos minutos;
websocket seria complexidade e consumo de bateria para resolver um problema que não existe nessa
escala.

## User stories

- Como participante, quero abrir o app no meu celular e ver os gastos que os outros lançaram.
- Como participante, quero que a lista atualize sozinha quando eu volto para o app, sem precisar
  puxar para recarregar.
- Como participante, quero que meu lançamento apareça imediatamente para mim, mesmo antes de eu
  saber que ele chegou no servidor.

## Requisitos funcionais

| ID | Requisito |
|---|---|
| RF-006-01 | Os dados são lidos do servidor a cada carregamento de tela. |
| RF-006-02 | Os dados são recarregados quando a janela/aba volta a receber foco. |
| RF-006-03 | Enquanto a aba está visível, os dados são recarregados a cada 30 segundos. |
| RF-006-04 | O polling é suspenso quando a aba está oculta, e retomado ao voltar. |
| RF-006-05 | Uma recarga em segundo plano não pisca a tela nem mostra spinner: só o carregamento inicial mostra estado de loading. |
| RF-006-06 | Após criar, editar ou excluir, os dados são recarregados do servidor. |
| RF-006-07 | Falha de rede exibe mensagem de erro sem apagar os dados já em tela. |
| RF-006-08 | Duas pessoas lançando gastos ao mesmo tempo não sobrescrevem uma à outra. |

## Regras de negócio

**Modelo de frescor** — a fonte da verdade é sempre o servidor. O cliente não guarda estado
persistente; o que ele tem em memória é um cache descartável da última resposta.

**Gatilhos de recarga** (RF-006-01 a RF-006-04):

| Gatilho | Quando |
|---|---|
| Montagem | Ao abrir qualquer tela |
| `focus` / `visibilitychange` | Ao voltar para o app — o caso mais comum no celular |
| Intervalo de 30s | Enquanto a aba está visível |
| Pós-mutação | Depois de criar, editar ou excluir |

O gatilho de foco é o que mais importa no uso real: no celular, o app fica em segundo plano quase
todo o tempo e voltar para ele é o momento natural de sincronizar.

**Recarga silenciosa (RF-006-05)** — trocar a tela por um spinner a cada 30 segundos seria pior do
que não atualizar. O estado de loading só aparece na primeira carga; as recargas seguintes
substituem os dados quando chegam.

**Concorrência (RF-006-08)** — as operações são independentes por linha: cada gasto tem `id` próprio
e criações concorrentes nunca colidem. Edições simultâneas do **mesmo** gasto seguem
_last-write-wins_ — a última gravação vence, sem aviso.

> **Limitação assumida:** não há detecção de conflito. Se duas pessoas editarem o mesmo gasto ao
> mesmo tempo, uma das alterações se perde silenciosamente. Numa viagem, isso é raríssimo (as
> pessoas lançam gastos diferentes) e o dado é fácil de corrigir olhando a lista. Detecção de
> conflito exigiria versionamento por linha e uma UI de resolução — complexidade desproporcional
> aqui, registrada como decisão consciente.

**Erro de rede (RF-006-07)** — sem sinal, a recarga falha em silêncio na tela e mantém os últimos
dados visíveis; o erro só é exibido de forma proeminente quando é uma ação do usuário (uma mutação)
que falhou. Perder o que já estava na tela por causa de uma falha de rede seria uma regressão de
usabilidade.

**Sessão expirada** — resposta `401` em qualquer chamada leva o cliente para `/login`
([RF-005-03](../005-acesso-por-senha/spec.md)).

## Fora de escopo

- Tempo real (websocket / SSE) — desproporcional para a frequência de lançamentos de uma viagem.
- Modo offline com fila de sincronização — [`backlog/008`](../backlog/008-pwa-offline.md).
- Detecção e resolução de conflito de edição — dívida registrada acima.
- Presença ("Ana está digitando") e notificação push.
- Atualização otimista antes da confirmação do servidor: o app espera a resposta, que é rápida o
  bastante e evita mostrar dado que pode não ter sido gravado.

## Critérios de aceite

**CA-01 — Ver o lançamento do outro**
Dado o app aberto em dois navegadores autenticados
Quando eu lanço um gasto no primeiro
Então ele aparece no segundo em até 30 segundos

**CA-02 — Recarga ao focar**
Dado o app aberto em segundo plano no navegador B
E um gasto lançado no navegador A
Quando eu volto para a aba do B
Então o gasto aparece imediatamente, sem eu recarregar a página

**CA-03 — Recarga silenciosa**
Dada a lista de gastos carregada
Quando ocorre uma recarga automática
Então a tela não mostra spinner nem esvazia a lista

**CA-04 — Polling pausado**
Dada a aba oculta
Então nenhuma requisição periódica é disparada

**CA-05 — Recarga após mutação**
Quando eu excluo um gasto
Então a lista e os saldos refletem a exclusão sem eu recarregar a página

**CA-06 — Falha de rede preserva a tela**
Dada a lista carregada
Quando o servidor fica inacessível e ocorre uma recarga automática
Então os dados anteriores continuam visíveis

**CA-07 — Criações concorrentes**
Quando dois navegadores criam gastos ao mesmo tempo
Então ambos existem, com ids distintos, e nenhum sobrescreve o outro

**CA-08 — Sessão expirada**
Dado que meu cookie expirou
Quando ocorre uma recarga automática
Então sou levado para `/login`
