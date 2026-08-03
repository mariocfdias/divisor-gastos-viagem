# Divisor de Gastos de Viagem

App web **mobile-first** para dividir os custos de uma viagem entre um grupo. Registre quem
participa, lance os gastos no momento em que acontecem e, no fim, veja **quem paga quanto para
quem** — com o menor número possível de transferências.

- 📱 Feito para o celular: alvos de toque grandes, teclado numérico no valor, navegação no rodapé
- 👥 Dados compartilhados entre todos os celulares do grupo
- 🔒 Acesso protegido por uma senha única combinada com o grupo
- 🧮 Divisão por gasto: quem não bebeu não paga a cerveja
- ✅ Registro de quem já pagou, para o acerto ter memória
- 💯 Contas que fecham no centavo — sempre

## Como funciona

1. **Pessoas** — cadastre quem participa da divisão.
2. **Gastos** — lance descrição, valor, quem pagou, tipo de pagamento e data/hora (já vem com a de
   agora). Marque quem entra no rateio daquele gasto.
3. **Resumo** — veja o total, a média por pessoa e o saldo de cada um.
4. **Acerto** — a lista de transferências que zera tudo: "Bruno paga R$ 140,00 para Ana". Quando
   alguém paga, um toque marca como quitado e os saldos se ajustam.

## Rodando localmente

Requer **Node 22.18 ou superior**.

```bash
npm install
cp .env.example .env.local     # ajuste a senha se quiser
npm run dev
```

Abra <http://localhost:3000> e entre com a senha do `.env.local` (padrão: `viagem2026`).

O banco é um arquivo SQLite criado sozinho em `data/dgv.db` no primeiro acesso — não é preciso subir
container nem criar conta em lugar nenhum para desenvolver.

### Variáveis de ambiente

| Variável | O que é |
|---|---|
| `APP_PASSWORD` | A senha compartilhada com o grupo. |
| `SESSION_SECRET` | Segredo que assina o cookie de sessão (mínimo 16 caracteres). Trocar desloga todo mundo. |
| `DATABASE_URL` | `file:./data/dgv.db` em dev; a URL do Turso em produção. |
| `DATABASE_AUTH_TOKEN` | Token do Turso. Vazio em dev. |
| `TRIP_NAME` | Nome da viagem criada no primeiro acesso. |

Nada disso vai para o repositório: só o `.env.example` é versionado.

### Scripts

```bash
npm run dev         # desenvolvimento
npm test            # testes do domínio e da autenticação
npm run typecheck   # tipos
npm run lint        # lint
npm run build       # build de produção
npm run db:migrate  # aplica as migrações (necessário só em produção)
```

## Deploy (Vercel + Turso)

O filesystem da Vercel é efêmero, então em produção o SQLite mora no **Turso** (libSQL). É o mesmo
SQL e o mesmo driver — muda só a URL.

**1. Crie o banco**

Pelo navegador, em [turso.tech](https://turso.tech): crie a conta, crie um banco, copie a **URL**
(`libsql://…`) e gere um **token**. É o caminho mais curto, já que você vai precisar do navegador
para a Vercel de qualquer forma.

Se preferir o terminal:

```bash
npm i -g turso
turso auth signup
turso db create divisor-gastos
turso db show divisor-gastos --url          # → DATABASE_URL
turso db tokens create divisor-gastos       # → DATABASE_AUTH_TOKEN
```

**2. Publique na Vercel**

Importe o repositório em [vercel.com/new](https://vercel.com/new) e configure as variáveis:

| Variável | Valor |
|---|---|
| `APP_PASSWORD` | a senha do grupo |
| `SESSION_SECRET` | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `DATABASE_URL` | a URL `libsql://…` do passo 1 |
| `DATABASE_AUTH_TOKEN` | o token do passo 1 |
| `TRIP_NAME` | o nome da viagem |

Pronto: cada `git push` publica uma nova versão. Mande o link e a senha no grupo — cada pessoa
digita a senha uma vez por celular e fica conectada por 30 dias.

**3. Schema do banco**

Não precisa fazer nada: o app aplica as migrações sozinho no primeiro acesso (`ensureSchema()` em
`src/server/db.ts`), e elas são idempotentes.

Se quiser aplicar antes, por conta própria:

```bash
DATABASE_URL="libsql://..." DATABASE_AUTH_TOKEN="..." npm run db:migrate
```

**4. Opcional — descobrir erro de schema antes dos seus amigos**

O workflow [`migrate.yml`](.github/workflows/migrate.yml) roda a migração no GitHub sempre que o
schema muda. Sem ele, um erro de migração só apareceria quando a primeira pessoa abrisse o app e
levasse um 500 — com ele, o commit fica vermelho e você fica sabendo antes.

Para ligar, cadastre em **Settings → Secrets and variables → Actions** os dois secrets:

| Secret | Valor |
|---|---|
| `DATABASE_URL` | a mesma URL `libsql://…` do passo 1 |
| `DATABASE_AUTH_TOKEN` | o mesmo token do passo 1 |

Sem esses secrets o workflow falha de propósito, em vez de migrar um arquivo local descartável e
passar verde sem ter feito nada.

### E o GitHub Pages?

Não dá, e vale saber por quê: o Pages serve **só arquivos estáticos**, sem servidor. Isso torna
impossíveis os dois requisitos centrais deste app — dados compartilhados entre celulares (alguém
precisa guardar o estado central) e senha de verdade (senha conferida no navegador é teatro: o JS é
público e qualquer um pula a checagem pelo DevTools). O raciocínio completo está na
[ADR-002](specs/000-visao-geral.md#adr-002--servidor-obrigatório-github-pages-descartado).

## Sobre a senha

Uma senha única, compartilhada com o grupo, conferida no servidor e trocada por um cookie assinado
de 30 dias.

Ela protege contra alguém que topa com a URL por acaso. Ela **não** protege contra quem tem a senha
(todos do grupo podem editar e apagar qualquer gasto), contra quem saiu do grupo (o acesso vale até
a senha ser trocada) nem contra um atacante determinado. E o app **não registra quem lançou cada
gasto** — todos usam a mesma credencial. Para uma lista de gastos de viagem entre amigos isso é
proporcional; se um dia não for, a [spec 014](specs/backlog/014-login-por-pessoa.md) descreve o
login por pessoa.

## Como este projeto é desenvolvido

Spec-based development: nenhuma feature é implementada antes de existir uma spec descrevendo o
comportamento esperado, com requisitos numerados e testáveis. Os IDs aparecem nos nomes dos testes,
ligando requisito → teste → código.

```
specs/
  README.md            o processo
  000-visao-geral.md   arquitetura, glossário, modelo de dados e ADRs
  001…006/, 013/       o que está implementado
  backlog/             o que está especificado para depois
```

Comece por [`specs/000-visao-geral.md`](specs/000-visao-geral.md).

**Implementado:** participantes · gastos · rateio e saldos · acerto de contas · acesso por senha ·
sincronização multi-device · registro de acertos pagos.

**Especificado no backlog:** múltiplas viagens · PWA e offline · multimoeda · anexo de recibos ·
export CSV/PDF · categorias e gráficos · login por pessoa.

## Arquitetura

```
Navegador (React, mobile-first)
   │  fetch com cookie de sessão
   ▼
src/middleware.ts ─── sem sessão? → /login (páginas) ou 401 (APIs)
   ▼
Route Handlers  src/app/api/…
   ▼
src/server/repository.ts ──► @libsql/client ──► SQLite (arquivo ou Turso)
   ▲
src/domain/  regras puras: dinheiro, rateio, saldos, acerto
```

O coração é `src/domain/`: TypeScript puro, sem Next, sem React, sem banco. É lá que fica a
matemática que precisa estar comprovadamente certa — inclusive a regra que faz **R$ 10,00 dividido
entre 3 pessoas** virar R$ 3,34 + R$ 3,33 + R$ 3,33, sem perder nem inventar centavo. Todo valor
trafega como inteiro de centavos, nunca como float
([ADR-001](specs/000-visao-geral.md#adr-001--dinheiro-em-centavos-inteiros)).

## Licença

MIT
