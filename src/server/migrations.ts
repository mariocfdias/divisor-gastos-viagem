/**
 * Migrações do banco (specs/000-visao-geral.md).
 *
 * Lista ordenada e append-only: uma migração já publicada nunca é editada,
 * apenas seguida por outra. Cada uma é aplicada uma única vez e registrada em
 * `schema_migrations`.
 */

export interface Migration {
  name: string
  statements: string[]
}

export const MIGRATIONS: Migration[] = [
  {
    name: '001_initial',
    statements: [
      `CREATE TABLE IF NOT EXISTS trips (
         id         TEXT PRIMARY KEY,
         name       TEXT NOT NULL,
         currency   TEXT NOT NULL DEFAULT 'BRL',
         created_at TEXT NOT NULL
       )`,

      `CREATE TABLE IF NOT EXISTS participants (
         id         TEXT PRIMARY KEY,
         trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
         name       TEXT NOT NULL,
         created_at TEXT NOT NULL
       )`,

      // Unicidade insensível a maiúsculas (RF-001-06): "Ana" e "ana" são a
      // mesma pessoa. O índice é o que garante isso mesmo com duas requisições
      // concorrentes tentando cadastrar o mesmo nome.
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_participants_trip_name
         ON participants (trip_id, lower(name))`,

      `CREATE TABLE IF NOT EXISTS expenses (
         id             TEXT PRIMARY KEY,
         trip_id        TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
         description    TEXT NOT NULL,
         amount_cents   INTEGER NOT NULL CHECK (amount_cents > 0),
         payer_id       TEXT NOT NULL REFERENCES participants(id),
         payment_method TEXT NOT NULL,
         occurred_at    TEXT NOT NULL,
         notes          TEXT,
         created_at     TEXT NOT NULL,
         updated_at     TEXT NOT NULL
       )`,

      `CREATE INDEX IF NOT EXISTS idx_expenses_trip_occurred
         ON expenses (trip_id, occurred_at DESC)`,

      // O rateio: quem entra na divisão de cada gasto (RF-002-05).
      // ON DELETE CASCADE aqui é correto — o rateio não existe sem o gasto e
      // não carrega informação própria (spec 002).
      `CREATE TABLE IF NOT EXISTS expense_shares (
         expense_id     TEXT NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
         participant_id TEXT NOT NULL REFERENCES participants(id),
         PRIMARY KEY (expense_id, participant_id)
       )`,

      `CREATE INDEX IF NOT EXISTS idx_expense_shares_participant
         ON expense_shares (participant_id)`,
    ],
  },

  {
    name: '002_settlements',
    statements: [
      // Pagamentos entre duas pessoas (spec 013).
      //
      // Entidade própria, e não uma flag na transferência sugerida: a
      // transferência é derivada dos saldos e muda a cada gasto lançado, então
      // não existe de forma estável para carregar estado. O que é fato é o
      // pagamento.
      `CREATE TABLE IF NOT EXISTS settlements (
         id                  TEXT PRIMARY KEY,
         trip_id             TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
         from_participant_id TEXT NOT NULL REFERENCES participants(id),
         to_participant_id   TEXT NOT NULL REFERENCES participants(id),
         amount_cents        INTEGER NOT NULL CHECK (amount_cents > 0),
         paid_at             TEXT NOT NULL,
         note                TEXT,
         created_at          TEXT NOT NULL,
         CHECK (from_participant_id <> to_participant_id)
       )`,

      `CREATE INDEX IF NOT EXISTS idx_settlements_trip_paid
         ON settlements (trip_id, paid_at DESC)`,

      // Usado para barrar a remoção de quem tem pagamento registrado (RF-001-07).
      `CREATE INDEX IF NOT EXISTS idx_settlements_from
         ON settlements (from_participant_id)`,

      `CREATE INDEX IF NOT EXISTS idx_settlements_to
         ON settlements (to_participant_id)`,
    ],
  },
]
