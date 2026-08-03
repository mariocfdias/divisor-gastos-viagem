import { NextResponse } from 'next/server'
import { settlementInputSchema } from '@/domain/schemas'
import { handleError, parseBody } from '@/server/http'
import {
  createSettlement,
  getOrCreateDefaultTrip,
  listSettlements,
} from '@/server/repository'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const trip = await getOrCreateDefaultTrip()
    return NextResponse.json({ settlements: await listSettlements(trip.id) })
  } catch (error) {
    return handleError(error)
  }
}

export async function POST(request: Request) {
  try {
    const trip = await getOrCreateDefaultTrip()
    const input = await parseBody(request, settlementInputSchema)
    const settlement = await createSettlement(trip.id, input)
    return NextResponse.json({ settlement }, { status: 201 })
  } catch (error) {
    return handleError(error)
  }
}
