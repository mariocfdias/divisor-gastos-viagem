/**
 * Saldos por participante (spec 003).
 *
 *   pago(p)  = soma dos gastos em que p é o pagador
 *   deve(p)  = soma das cotas de p nos rateios de que participa
 *   saldo(p) = pago(p) - deve(p)
 *
 * Invariante: a soma de todos os saldos é exatamente zero (RF-003-08).
 */

import { splitCents } from './money'
import type { Balance, Expense, Participant } from './types'

/**
 * Cotas de um gasto: quanto cada participante do rateio deve dele
 * (RF-003-05, RF-003-07).
 *
 * A ordenação por id é o que garante o determinismo exigido por RF-003-06:
 * o mesmo gasto sempre produz as mesmas cotas, independentemente da ordem em
 * que o banco devolveu as linhas.
 */
export function computeShares(expense: Expense): Map<string, number> {
  const ids = [...new Set(expense.shareIds)].sort()
  const amounts = splitCents(expense.amountCents, ids.length)
  return new Map(ids.map((id, i) => [id, amounts[i]]))
}

/**
 * Saldo de cada participante. Participantes sem nenhum gasto aparecem com
 * saldo zero, não são omitidos (RF-003-09).
 */
export function computeBalances(
  participants: Participant[],
  expenses: Expense[],
): Balance[] {
  const paid = new Map<string, number>()
  const owed = new Map<string, number>()

  for (const expense of expenses) {
    paid.set(expense.payerId, (paid.get(expense.payerId) ?? 0) + expense.amountCents)

    for (const [participantId, share] of computeShares(expense)) {
      owed.set(participantId, (owed.get(participantId) ?? 0) + share)
    }
  }

  return participants.map((participant) => {
    const paidCents = paid.get(participant.id) ?? 0
    const owedCents = owed.get(participant.id) ?? 0
    return {
      participantId: participant.id,
      name: participant.name,
      paidCents,
      owedCents,
      balanceCents: paidCents - owedCents,
    }
  })
}

/** Total gasto na viagem (RF-003-01). */
export function computeTotal(expenses: Expense[]): number {
  return expenses.reduce((sum, expense) => sum + expense.amountCents, 0)
}

/**
 * Média por participante (RF-003-02). Valor informativo: não participa de
 * nenhum cálculo de saldo, por isso não precisa de distribuição de resto.
 */
export function computeAveragePerParticipant(
  expenses: Expense[],
  participantCount: number,
): number {
  if (participantCount <= 0) return 0
  return Math.round(computeTotal(expenses) / participantCount)
}
