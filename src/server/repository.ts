/**
 * Acesso aos dados. Camada fina sobre o SQL, responsável também pelas regras
 * de integridade que dependem do banco (specs 001 e 002).
 */

import type { Row } from '@libsql/client'
import type {
  Expense,
  Participant,
  PaymentMethod,
  Settlement,
  Trip,
} from '@/domain/types'
import type {
  ExpenseInput,
  ParticipantInput,
  SettlementInput,
} from '@/domain/schemas'
import { getDb } from './db'
import { badRequest, conflict, notFound } from './errors'

/** Id fixo da viagem padrão do MVP (ADR-005). */
const DEFAULT_TRIP_ID = 'default'

const newId = () => crypto.randomUUID()
const now = () => new Date().toISOString()

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Error && /UNIQUE constraint failed/i.test(error.message)
  )
}

function toTrip(row: Row): Trip {
  return {
    id: String(row.id),
    name: String(row.name),
    currency: String(row.currency),
    createdAt: String(row.created_at),
  }
}

function toParticipant(row: Row): Participant {
  return {
    id: String(row.id),
    tripId: String(row.trip_id),
    name: String(row.name),
    createdAt: String(row.created_at),
  }
}

function toSettlement(row: Row): Settlement {
  return {
    id: String(row.id),
    tripId: String(row.trip_id),
    fromParticipantId: String(row.from_participant_id),
    toParticipantId: String(row.to_participant_id),
    amountCents: Number(row.amount_cents),
    paidAt: String(row.paid_at),
    note: row.note === null ? null : String(row.note),
    createdAt: String(row.created_at),
  }
}

function toExpense(row: Row, shareIds: string[]): Expense {
  return {
    id: String(row.id),
    tripId: String(row.trip_id),
    description: String(row.description),
    amountCents: Number(row.amount_cents),
    payerId: String(row.payer_id),
    paymentMethod: String(row.payment_method) as PaymentMethod,
    occurredAt: String(row.occurred_at),
    notes: row.notes === null ? null : String(row.notes),
    shareIds,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
}

/**
 * A viagem sobre a qual o MVP opera. Criada no primeiro acesso com um id fixo,
 * o que torna a criação idempotente mesmo com requisições concorrentes.
 */
export async function getOrCreateDefaultTrip(): Promise<Trip> {
  const db = await getDb()
  await db.execute({
    sql: `INSERT INTO trips (id, name, currency, created_at)
          VALUES (?, ?, 'BRL', ?)
          ON CONFLICT(id) DO NOTHING`,
    args: [DEFAULT_TRIP_ID, process.env.TRIP_NAME?.trim() || 'Nossa Viagem', now()],
  })

  const result = await db.execute({
    sql: 'SELECT * FROM trips WHERE id = ?',
    args: [DEFAULT_TRIP_ID],
  })
  return toTrip(result.rows[0])
}

// ---------------------------------------------------------------- participantes

/** Participantes em ordem alfabética (RF-001-01). */
export async function listParticipants(tripId: string): Promise<Participant[]> {
  const db = await getDb()
  const result = await db.execute({
    sql: 'SELECT * FROM participants WHERE trip_id = ? ORDER BY name COLLATE NOCASE',
    args: [tripId],
  })
  return result.rows.map(toParticipant)
}

export async function createParticipant(
  tripId: string,
  input: ParticipantInput,
): Promise<Participant> {
  const db = await getDb()
  const participant: Participant = {
    id: newId(),
    tripId,
    name: input.name,
    createdAt: now(),
  }

  try {
    await db.execute({
      sql: `INSERT INTO participants (id, trip_id, name, created_at)
            VALUES (?, ?, ?, ?)`,
      args: [participant.id, tripId, participant.name, participant.createdAt],
    })
  } catch (error) {
    // RF-001-06: unicidade insensível a maiúsculas, garantida pelo índice.
    if (isUniqueViolation(error)) {
      throw conflict(`Já existe alguém chamado "${input.name}" nesta viagem.`)
    }
    throw error
  }

  return participant
}

export async function updateParticipant(
  tripId: string,
  id: string,
  input: ParticipantInput,
): Promise<Participant> {
  const db = await getDb()
  try {
    const result = await db.execute({
      sql: 'UPDATE participants SET name = ? WHERE id = ? AND trip_id = ?',
      args: [input.name, id, tripId],
    })
    if (result.rowsAffected === 0) throw notFound('Participante não encontrado.')
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw conflict(`Já existe alguém chamado "${input.name}" nesta viagem.`)
    }
    throw error
  }

  const result = await db.execute({
    sql: 'SELECT * FROM participants WHERE id = ?',
    args: [id],
  })
  return toParticipant(result.rows[0])
}

/**
 * Remove um participante sem vínculo com gastos (RF-001-04).
 *
 * Com vínculo, a remoção é recusada (RF-001-07): apagar em cascata destruiria
 * histórico financeiro e mudaria silenciosamente o saldo de todo mundo.
 */
export async function deleteParticipant(tripId: string, id: string): Promise<void> {
  const db = await getDb()

  const participant = await db.execute({
    sql: 'SELECT name FROM participants WHERE id = ? AND trip_id = ?',
    args: [id, tripId],
  })
  if (participant.rows.length === 0) throw notFound('Participante não encontrado.')
  const name = String(participant.rows[0].name)

  const [paidResult, sharedResult, settledResult] = await Promise.all([
    db.execute({
      sql: 'SELECT COUNT(*) AS total FROM expenses WHERE payer_id = ?',
      args: [id],
    }),
    db.execute({
      sql: 'SELECT COUNT(*) AS total FROM expense_shares WHERE participant_id = ?',
      args: [id],
    }),
    db.execute({
      sql: `SELECT COUNT(*) AS total FROM settlements
            WHERE from_participant_id = ? OR to_participant_id = ?`,
      args: [id, id],
    }),
  ])

  const paidCount = Number(paidResult.rows[0].total)
  const sharedCount = Number(sharedResult.rows[0].total)
  const settledCount = Number(settledResult.rows[0].total)

  if (paidCount > 0 || sharedCount > 0 || settledCount > 0) {
    const motivos: string[] = []
    if (paidCount > 0) {
      motivos.push(`pagou ${paidCount} ${paidCount === 1 ? 'gasto' : 'gastos'}`)
    }
    if (sharedCount > 0) {
      motivos.push(
        `participa do rateio de ${sharedCount} ${sharedCount === 1 ? 'gasto' : 'gastos'}`,
      )
    }
    // Pagamento registrado é vínculo como qualquer outro (spec 013): remover
    // deixaria a linha de settlements apontando para alguém que não existe.
    if (settledCount > 0) {
      motivos.push(
        `tem ${settledCount} ${settledCount === 1 ? 'pagamento registrado' : 'pagamentos registrados'} no acerto`,
      )
    }
    // "registros" e não "gastos": o vínculo pode ser um pagamento do acerto.
    // Frase sem particípio de gênero: não dá para saber o de cada nome.
    throw conflict(
      `Não é possível remover ${name}: ${motivos.join(' e ')}. ` +
        'Exclua ou edite esses registros primeiro.',
    )
  }

  await db.execute({
    sql: 'DELETE FROM participants WHERE id = ? AND trip_id = ?',
    args: [id, tripId],
  })
}

// ---------------------------------------------------------------------- gastos

/** Gastos do mais recente para o mais antigo (RF-002-09), com o rateio junto. */
export async function listExpenses(tripId: string): Promise<Expense[]> {
  const db = await getDb()

  const [expenseResult, shareResult] = await Promise.all([
    db.execute({
      sql: `SELECT * FROM expenses
            WHERE trip_id = ?
            ORDER BY occurred_at DESC, created_at DESC`,
      args: [tripId],
    }),
    db.execute({
      sql: `SELECT s.expense_id, s.participant_id
            FROM expense_shares s
            JOIN expenses e ON e.id = s.expense_id
            WHERE e.trip_id = ?`,
      args: [tripId],
    }),
  ])

  const sharesByExpense = new Map<string, string[]>()
  for (const row of shareResult.rows) {
    const expenseId = String(row.expense_id)
    const list = sharesByExpense.get(expenseId)
    if (list) list.push(String(row.participant_id))
    else sharesByExpense.set(expenseId, [String(row.participant_id)])
  }

  return expenseResult.rows.map((row) =>
    toExpense(row, sharesByExpense.get(String(row.id)) ?? []),
  )
}

export async function getExpense(tripId: string, id: string): Promise<Expense> {
  const db = await getDb()
  const [expenseResult, shareResult] = await Promise.all([
    db.execute({
      sql: 'SELECT * FROM expenses WHERE id = ? AND trip_id = ?',
      args: [id, tripId],
    }),
    db.execute({
      sql: 'SELECT participant_id FROM expense_shares WHERE expense_id = ?',
      args: [id],
    }),
  ])

  if (expenseResult.rows.length === 0) throw notFound('Gasto não encontrado.')
  return toExpense(
    expenseResult.rows[0],
    shareResult.rows.map((row) => String(row.participant_id)),
  )
}

/**
 * Confere que pagador e rateio pertencem à viagem antes de gravar. Fazer isso
 * aqui, e não só via foreign key, é o que permite uma mensagem de erro que diz
 * qual é o problema.
 */
async function assertParticipantsBelongToTrip(tripId: string, input: ExpenseInput) {
  const participants = await listParticipants(tripId)
  const known = new Set(participants.map((p) => p.id))

  if (!known.has(input.payerId)) {
    throw badRequest('Quem pagou precisa ser um participante desta viagem.')
  }
  const desconhecido = input.shareIds.find((id) => !known.has(id))
  if (desconhecido) {
    throw badRequest('O rateio inclui alguém que não é participante desta viagem.')
  }
}

export async function createExpense(
  tripId: string,
  input: ExpenseInput,
): Promise<Expense> {
  await assertParticipantsBelongToTrip(tripId, input)

  const db = await getDb()
  const timestamp = now()
  const id = newId()

  await db.batch(
    [
      {
        sql: `INSERT INTO expenses
                (id, trip_id, description, amount_cents, payer_id,
                 payment_method, occurred_at, notes, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          id,
          tripId,
          input.description,
          input.amountCents,
          input.payerId,
          input.paymentMethod,
          input.occurredAt,
          input.notes,
          timestamp,
          timestamp,
        ],
      },
      ...input.shareIds.map((participantId) => ({
        sql: 'INSERT INTO expense_shares (expense_id, participant_id) VALUES (?, ?)',
        args: [id, participantId],
      })),
    ],
    'write',
  )

  return getExpense(tripId, id)
}

/**
 * Atualiza um gasto. O rateio enviado **substitui** o anterior por inteiro, sem
 * merge (spec 002): mantém a operação idempotente e evita estado ambíguo
 * quando duas pessoas editam o mesmo gasto.
 */
export async function updateExpense(
  tripId: string,
  id: string,
  input: ExpenseInput,
): Promise<Expense> {
  await getExpense(tripId, id)
  await assertParticipantsBelongToTrip(tripId, input)

  const db = await getDb()
  await db.batch(
    [
      {
        sql: `UPDATE expenses
              SET description = ?, amount_cents = ?, payer_id = ?,
                  payment_method = ?, occurred_at = ?, notes = ?, updated_at = ?
              WHERE id = ? AND trip_id = ?`,
        args: [
          input.description,
          input.amountCents,
          input.payerId,
          input.paymentMethod,
          input.occurredAt,
          input.notes,
          now(),
          id,
          tripId,
        ],
      },
      { sql: 'DELETE FROM expense_shares WHERE expense_id = ?', args: [id] },
      ...input.shareIds.map((participantId) => ({
        sql: 'INSERT INTO expense_shares (expense_id, participant_id) VALUES (?, ?)',
        args: [id, participantId],
      })),
    ],
    'write',
  )

  return getExpense(tripId, id)
}

/**
 * Exclui o gasto e o seu rateio (spec 002).
 *
 * O rateio é apagado explicitamente em vez de depender do `ON DELETE CASCADE`:
 * a cascata do SQLite só age com `PRAGMA foreign_keys = ON`, que é por
 * conexão, e não vale arriscar deixar linhas órfãs se o pool abrir outra.
 */
export async function deleteExpense(tripId: string, id: string): Promise<void> {
  const db = await getDb()
  const [, expenseResult] = await db.batch(
    [
      {
        sql: `DELETE FROM expense_shares
              WHERE expense_id IN (SELECT id FROM expenses WHERE id = ? AND trip_id = ?)`,
        args: [id, tripId],
      },
      {
        sql: 'DELETE FROM expenses WHERE id = ? AND trip_id = ?',
        args: [id, tripId],
      },
    ],
    'write',
  )

  if (expenseResult.rowsAffected === 0) throw notFound('Gasto não encontrado.')
}

// ------------------------------------------------------------------ pagamentos

/** Pagamentos do mais recente para o mais antigo (RF-013-06). */
export async function listSettlements(tripId: string): Promise<Settlement[]> {
  const db = await getDb()
  const result = await db.execute({
    sql: `SELECT * FROM settlements
          WHERE trip_id = ?
          ORDER BY paid_at DESC, created_at DESC`,
    args: [tripId],
  })
  return result.rows.map(toSettlement)
}

export async function createSettlement(
  tripId: string,
  input: SettlementInput,
): Promise<Settlement> {
  const participants = await listParticipants(tripId)
  const known = new Set(participants.map((p) => p.id))

  if (!known.has(input.fromParticipantId)) {
    throw badRequest('Quem pagou precisa ser um participante desta viagem.')
  }
  if (!known.has(input.toParticipantId)) {
    throw badRequest('Quem recebeu precisa ser um participante desta viagem.')
  }

  const settlement: Settlement = {
    id: newId(),
    tripId,
    fromParticipantId: input.fromParticipantId,
    toParticipantId: input.toParticipantId,
    amountCents: input.amountCents,
    paidAt: input.paidAt,
    note: input.note,
    createdAt: now(),
  }

  const db = await getDb()
  await db.execute({
    sql: `INSERT INTO settlements
            (id, trip_id, from_participant_id, to_participant_id,
             amount_cents, paid_at, note, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      settlement.id,
      tripId,
      settlement.fromParticipantId,
      settlement.toParticipantId,
      settlement.amountCents,
      settlement.paidAt,
      settlement.note,
      settlement.createdAt,
    ],
  })

  return settlement
}

/** Exclui um pagamento, revertendo seu efeito nos saldos (RF-013-07). */
export async function deleteSettlement(tripId: string, id: string): Promise<void> {
  const db = await getDb()
  const result = await db.execute({
    sql: 'DELETE FROM settlements WHERE id = ? AND trip_id = ?',
    args: [id, tripId],
  })
  if (result.rowsAffected === 0) throw notFound('Pagamento não encontrado.')
}
