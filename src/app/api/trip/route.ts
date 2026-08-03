import { NextResponse } from 'next/server'
import { handleError } from '@/server/http'
import {
  getOrCreateDefaultTrip,
  listExpenses,
  listParticipants,
  listSettlements,
} from '@/server/repository'

export const dynamic = 'force-dynamic'

/**
 * Estado completo da viagem numa única requisição.
 *
 * Participantes, gastos e pagamentos vêm juntos porque as telas precisam dos
 * três: saldos e acerto são derivados no cliente pelas funções puras de
 * `src/domain`. Uma chamada só também evita a tela montar com dados de
 * instantes diferentes — um saldo calculado com gasto novo e pagamento velho
 * estaria simplesmente errado.
 */
export async function GET() {
  try {
    const trip = await getOrCreateDefaultTrip()
    const [participants, expenses, settlements] = await Promise.all([
      listParticipants(trip.id),
      listExpenses(trip.id),
      listSettlements(trip.id),
    ])
    return NextResponse.json({ trip, participants, expenses, settlements })
  } catch (error) {
    return handleError(error)
  }
}
