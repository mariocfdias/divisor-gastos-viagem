# 008 — PWA e uso offline

> **Status:** backlog · **Depende de:** nada · **Custo estimado:** alto (a fila de sincronização é o
> caro, não o PWA)

## Contexto

Viagem é exatamente o cenário onde a internet falha: avião, estrada, roaming caro, restaurante no
subsolo. Hoje, sem rede, o app não abre e o gasto não é lançado — e gasto não lançado na hora
raramente é lançado depois.

Duas metades, com custos muito diferentes:
1. **PWA** — instalar na home screen e abrir como app. Barato, alto impacto percebido.
2. **Offline de verdade** — lançar sem rede e sincronizar depois. Caro, porque exige fila e
   reconciliação.

Vale entregar em duas etapas: a metade barata primeiro.

## User stories

- Como participante, quero o ícone do app na tela inicial, sem passar pelo navegador.
- Como participante, quero lançar um gasto sem sinal e confiar que ele sobe sozinho depois.
- Como participante, quero ver claramente o que ainda não sincronizou.

## Requisitos funcionais

### Etapa 1 — PWA
| ID | Requisito |
|---|---|
| RF-008-01 | O app tem `manifest.json` com nome, ícones e cor de tema, e é instalável. |
| RF-008-02 | Instalado, abre em tela cheia, sem barra de navegador. |
| RF-008-03 | Um service worker faz cache do app shell, permitindo abrir sem rede. |
| RF-008-04 | Sem rede, o app abre mostrando os últimos dados carregados, marcados como possivelmente desatualizados. |

### Etapa 2 — Offline com fila
| ID | Requisito |
|---|---|
| RF-008-05 | Criar, editar e excluir funcionam offline, gravando numa fila local (IndexedDB). |
| RF-008-06 | Itens pendentes aparecem na UI com indicação visual de "não sincronizado". |
| RF-008-07 | Ao voltar a rede, a fila é enviada automaticamente, em ordem. |
| RF-008-08 | Um indicador global mostra o estado: online / offline / sincronizando / N pendentes. |
| RF-008-09 | Item que falha ao sincronizar não é perdido: fica na fila com o erro, e pode ser reenviado ou descartado manualmente. |

## Regras de negócio

- **IDs gerados no cliente** (UUID) para operações offline — sem isso não há como o cliente
  referenciar um gasto ainda não gravado, nem tornar o reenvio idempotente. Exige o servidor aceitar
  `id` vindo do cliente, com validação de formato e de unicidade.
- **Reenvio idempotente:** enviar duas vezes a mesma operação não pode gerar dois gastos. O `id` do
  cliente é a chave da idempotência.
- **Ordem preservada:** as operações da fila sobem na ordem em que foram feitas, para que
  "criar depois editar" não vire "editar depois criar".
- **Conflito:** last-write-wins, como em [006](../006-sincronizacao-multi-device/spec.md). Uma edição
  offline pode sobrescrever uma edição online mais recente — limitação a documentar na UI.
- **Autenticação offline:** o cookie de sessão continua válido por 30 dias, então o app abre. Se
  expirar sem rede, mostra a tela de login e mantém a fila intacta para depois.
- **Limite da fila:** acima de ~200 operações pendentes, avisar o usuário — sinal de que algo está
  errado na sincronização.

## Fora de escopo

- Resolução interativa de conflito.
- Push notification.
- Cache de imagens de recibo — depende de [010](010-anexo-de-recibos.md).

## Critérios de aceite

**CA-01** Quando abro o app no celular, então recebo a opção de instalar na tela inicial.
**CA-02** Dado o app instalado e o modo avião ligado, quando abro, então vejo os últimos dados com
aviso de desatualização.
**CA-03** Dado que estou offline, quando lanço um gasto, então ele aparece na lista marcado como
pendente.
**CA-04** Dado um gasto pendente, quando a rede volta, então ele é enviado e a marcação some.
**CA-05** Dado que a sincronização de um item falha, então ele continua na fila com o erro visível e
opção de reenviar.
**CA-06** Quando o mesmo item pendente é enviado duas vezes, então apenas um gasto existe no servidor.
