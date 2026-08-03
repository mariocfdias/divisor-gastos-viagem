import { NextResponse } from 'next/server'
import { handleError } from '@/server/http'
import { getOrCreateDefaultTrip, listExpenses, listParticipants } from '@/server/repository'

export const dynamic = 'force-dynamic'

/**
 * Estado completo da viagem numa única requisição.
 *
 * Participantes e gastos vêm juntos porque toda tela precisa dos dois: saldos
 * e acerto são derivados no cliente pelas funções puras de `src/domain`. Uma
 * chamada só também evita a tela montar com dados de instantes diferentes.
 */
export async function GET() {
  try {
    const trip = await getOrCreateDefaultTrip()
    const [participants, expenses] = await Promise.all([
      listParticipants(trip.id),
      listExpenses(trip.id),
    ])
    return NextResponse.json({ trip, participants, expenses })
  } catch (error) {
    return handleError(error)
  }
}
