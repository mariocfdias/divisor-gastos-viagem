# 000 — Visão geral

## O problema

Um grupo viaja junto. Durante a viagem, pessoas diferentes pagam contas diferentes: um paga o
Airbnb, outra abastece o carro, outro paga o jantar em que nem todo mundo estava. No fim, ninguém
lembra de nada e o acerto vira uma planilha improvisada no grupo do WhatsApp — ou pior, ninguém
acerta.

Este app registra os gastos no momento em que acontecem, direto do celular, e no fim diz exatamente
**quem paga quanto para quem**, com o menor número possível de transferências.

## Escopo do MVP

| Spec | Feature |
|---|---|
| [001](001-participantes/spec.md) | Participantes |
| [002](002-gastos/spec.md) | Gastos |
| [003](003-rateio-e-saldos/spec.md) | Rateio e saldos |
| [004](004-acerto-de-contas/spec.md) | Acerto de contas |
| [005](005-acesso-por-senha/spec.md) | Acesso por senha compartilhada |
| [006](006-sincronizacao-multi-device/spec.md) | Sincronização multi-device |
| [013](013-registro-de-acertos-pagos/spec.md) | Registro de acertos já pagos |

Features especificadas para depois estão em [`backlog/`](backlog/).

## Glossário

| Termo | Significado |
|---|---|
| **Viagem** | O contexto que agrupa participantes e gastos. O MVP opera sobre uma viagem só. |
| **Participante** | Pessoa que participa da divisão. Não é uma conta de usuário — é só um nome. |
| **Gasto** | Uma despesa: descrição, valor, quem pagou, tipo de pagamento, data/hora e rateio. |
| **Rateio** | O conjunto de participantes entre os quais um gasto específico é dividido. |
| **Cota** | O que cada participante do rateio deve daquele gasto (valor ÷ nº de participantes). |
| **Saldo** | Por pessoa: `total que pagou − total que deve`. Positivo = tem a receber. |
| **Acerto** | A lista de transferências que zera todos os saldos. |
| **Pagamento** | Uma transferência **já feita** entre duas pessoas, registrada no app. |

## Arquitetura

```
Navegador (React, mobile-first, client components)
   │  fetch com cookie de sessão
   ▼
middleware.ts ──── sem cookie válido? → /login (páginas) ou 401 (APIs)
   ▼
Route Handlers   src/app/api/{auth,participants,expenses}
   ▼
src/server/repository.ts ──► @libsql/client ──► SQLite
                                                  dev:  file:./data/dgv.db
                                                  prod: libsql://…turso.io
   ▲
src/domain/   regras puras (dinheiro, rateio, saldos, acerto) — sem dependência de framework
```

`src/domain` não importa nada do Next, do React ou do banco. É TypeScript puro, testável com
`npm test` em milissegundos, e é onde mora a lógica que realmente importa. Os Route Handlers são
CRUD fino por cima do repositório.

## Modelo de dados

```sql
trips          (id, name, currency, created_at)
participants   (id, trip_id → trips, name, created_at, UNIQUE(trip_id, name))
expenses       (id, trip_id → trips, description, amount_cents, payer_id → participants,
                payment_method, occurred_at, notes, created_at, updated_at)
expense_shares (expense_id → expenses, participant_id → participants,
                PRIMARY KEY(expense_id, participant_id))
settlements    (id, trip_id → trips, from_participant_id → participants,
                to_participant_id → participants, amount_cents, paid_at, note, created_at)
```

`expense_shares` é o que permite "quem não bebeu não paga a cerveja": cada gasto carrega
explicitamente a lista de quem entra no rateio dele.

---

## Decisões de arquitetura

### ADR-001 — Dinheiro em centavos inteiros

**Decisão:** todo valor monetário trafega e é persistido como `number` inteiro de centavos
(`amount_cents`). Nunca `float`.

**Por quê:** `0.1 + 0.2 !== 0.3` em ponto flutuante. Numa divisão de conta, esse erro acumula e o
acerto final fecha com uma diferença de centavos que ninguém consegue explicar — exatamente o tipo
de coisa que destrói a confiança no app. Com inteiros, a soma dos saldos fecha em zero exato,
sempre.

**Consequência:** conversão nas bordas — `parseAmount` na entrada, `formatCents` na exibição. O
miolo do sistema só vê inteiros.

### ADR-002 — Servidor obrigatório, GitHub Pages descartado

**Decisão:** o app roda como Next.js com backend. Não há build estático.

**Por quê:** dois requisitos mataram a opção estática. (a) Os dados não podem ficar presos a um
device — dado compartilhado exige alguém guardando o estado central, e o GitHub Pages só entrega
arquivos. (b) O acesso é protegido por senha — senha verificada no navegador é teatro, já que o JS é
público e qualquer um pula a checagem pelo DevTools. Proteção real exige o servidor recusando a
requisição.

**Consequência:** o app precisa de hospedagem (Vercel) e de um banco gerenciado (Turso). Em troca,
uma única implementação de storage e nenhum adaptador duplicado.

### ADR-003 — SQLite via libSQL (Turso)

**Decisão:** `@libsql/client` como driver único, com a URL decidindo o destino: `file:./data/dgv.db`
em desenvolvimento, `libsql://…turso.io` em produção.

**Por quê:** o volume de dados de uma viagem é minúsculo (centenas de linhas). SQLite dá o dialeto
mais simples possível, e o Turso resolve o problema de o filesystem da Vercel ser efêmero — sem
trocar de banco nem de SQL entre os ambientes. Rodar `npm run dev` não exige subir container nem
criar conta em lugar nenhum: o arquivo é criado sozinho.

**Consequência:** as queries ficam no subconjunto comum SQLite/libSQL. Nada de extensões exóticas.

### ADR-004 — Senha única compartilhada, não contas de usuário

**Decisão:** uma senha só para todo o grupo, em env var, verificada no servidor, trocada por um
cookie de sessão assinado.

**Por quê:** o grupo é pequeno e confiável; cadastro individual seria mais fricção do que o app
inteiro. A ameaça real é alguém topar com a URL por acaso, não um atacante dedicado.

**Consequência assumida:** o app **não sabe quem lançou cada gasto**, e quem tem a senha tem acesso
total. Quem sai do grupo continua com acesso até a senha ser trocada. Auditoria por pessoa está
especificada em [`backlog/014-login-por-pessoa.md`](backlog/014-login-por-pessoa.md).

### ADR-005 — Uma viagem no MVP, `trip_id` no schema desde o início

**Decisão:** a UI opera sobre uma viagem padrão, criada automaticamente no primeiro acesso, mas
todas as tabelas já carregam `trip_id`.

**Por quê:** múltiplas viagens é uma feature de UI e de navegação, não de dados. Deixar a chave no
schema desde o começo custa quase nada agora e evita uma migração destrutiva depois.

**Consequência:** o repositório sempre recebe um `tripId`; hoje ele vem de `getOrCreateDefaultTrip()`.

### ADR-006 — Pagamento é entidade, não marcação na transferência

**Decisão:** os acertos já pagos vivem na tabela `settlements`, como fato próprio. A transferência
sugerida não guarda estado nenhum.

**Por quê:** a transferência sugerida é **derivada** dos saldos e muda toda vez que alguém lança um
gasto — ela não existe de forma estável para carregar uma flag "pago". Ligar a flag a algo que se
recalcula levaria a marcações apontando para transferências que não existem mais. O pagamento, ao
contrário, é um fato imutável: fulano transferiu tanto para sicrano em tal momento.

**Consequência:** os saldos passam a somar `+ pagamentos_feitos − pagamentos_recebidos`, e o acerto
simplesmente recalcula o que falta a partir deles — o algoritmo guloso não precisou de nenhuma
alteração. A invariante de soma zero continua valendo, porque todo pagamento move a mesma quantia
entre duas pessoas. Excluir um pagamento reverte o efeito naturalmente, sem lógica de desfazer.
