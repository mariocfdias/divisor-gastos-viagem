/** Agrega tudo que as telas de resumo e acerto precisam. */

import {
  computeAveragePerParticipant,
  computeBalances,
  computeSettledTotal,
  computeTotal,
} from './balances'
import { computeSettlement, totalToTransfer } from './settlement'
import type { Expense, Participant, Settlement, TripSummary } from './types'

export function computeTripSummary(
  participants: Participant[],
  expenses: Expense[],
  settlements: Settlement[] = [],
): TripSummary {
  const balances = computeBalances(participants, expenses, settlements)
  const transfers = computeSettlement(balances)

  return {
    totalCents: computeTotal(expenses),
    averagePerParticipantCents: computeAveragePerParticipant(
      expenses,
      participants.length,
    ),
    balances,
    transfers,
    settledCents: computeSettledTotal(settlements),
    remainingCents: totalToTransfer(transfers),
  }
}
