/** Agrega tudo que as telas de resumo e acerto precisam. */

import {
  computeAveragePerParticipant,
  computeBalances,
  computeTotal,
} from './balances'
import { computeSettlement } from './settlement'
import type { Expense, Participant, TripSummary } from './types'

export function computeTripSummary(
  participants: Participant[],
  expenses: Expense[],
): TripSummary {
  const balances = computeBalances(participants, expenses)
  return {
    totalCents: computeTotal(expenses),
    averagePerParticipantCents: computeAveragePerParticipant(
      expenses,
      participants.length,
    ),
    balances,
    transfers: computeSettlement(balances),
  }
}
