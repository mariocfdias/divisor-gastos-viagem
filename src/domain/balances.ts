/**
 * Saldos por participante (specs 003 e 013).
 *
 *   pago(p)  = soma dos gastos em que p é o pagador
 *   deve(p)  = soma das cotas de p nos rateios de que participa
 *   saldo(p) = pago(p) - deve(p) + transferiu(p) - recebeu(p)
 *
 * Invariante: a soma de todos os saldos é exatamente zero (RF-003-08). Os
 * pagamentos não a ameaçam — cada um move a mesma quantia entre duas pessoas.
 */

import { splitCents } from './money'
import type { Balance, Expense, Participant, Settlement } from './types'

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
 *
 * Quem já transferiu no acerto tem o saldo elevado (quitou dívida); quem
 * recebeu, reduzido (RF-013-03).
 */
export function computeBalances(
  participants: Participant[],
  expenses: Expense[],
  settlements: Settlement[] = [],
): Balance[] {
  const paid = new Map<string, number>()
  const owed = new Map<string, number>()
  const settledPaid = new Map<string, number>()
  const settledReceived = new Map<string, number>()

  for (const expense of expenses) {
    paid.set(expense.payerId, (paid.get(expense.payerId) ?? 0) + expense.amountCents)

    for (const [participantId, share] of computeShares(expense)) {
      owed.set(participantId, (owed.get(participantId) ?? 0) + share)
    }
  }

  for (const settlement of settlements) {
    settledPaid.set(
      settlement.fromParticipantId,
      (settledPaid.get(settlement.fromParticipantId) ?? 0) + settlement.amountCents,
    )
    settledReceived.set(
      settlement.toParticipantId,
      (settledReceived.get(settlement.toParticipantId) ?? 0) + settlement.amountCents,
    )
  }

  return participants.map((participant) => {
    const paidCents = paid.get(participant.id) ?? 0
    const owedCents = owed.get(participant.id) ?? 0
    const settlementsPaidCents = settledPaid.get(participant.id) ?? 0
    const settlementsReceivedCents = settledReceived.get(participant.id) ?? 0
    return {
      participantId: participant.id,
      name: participant.name,
      paidCents,
      owedCents,
      settlementsPaidCents,
      settlementsReceivedCents,
      balanceCents:
        paidCents - owedCents + settlementsPaidCents - settlementsReceivedCents,
    }
  })
}

/** Soma dos pagamentos já registrados (RF-013-08). */
export function computeSettledTotal(settlements: Settlement[]): number {
  return settlements.reduce((sum, settlement) => sum + settlement.amountCents, 0)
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
