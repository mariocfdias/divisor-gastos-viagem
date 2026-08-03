import { NextResponse } from 'next/server'
import { participantInputSchema } from '@/domain/schemas'
import { handleError, parseBody } from '@/server/http'
import { createParticipant, getOrCreateDefaultTrip, listParticipants } from '@/server/repository'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const trip = await getOrCreateDefaultTrip()
    return NextResponse.json({ participants: await listParticipants(trip.id) })
  } catch (error) {
    return handleError(error)
  }
}

export async function POST(request: Request) {
  try {
    const trip = await getOrCreateDefaultTrip()
    const input = await parseBody(request, participantInputSchema)
    const participant = await createParticipant(trip.id, input)
    return NextResponse.json({ participant }, { status: 201 })
  } catch (error) {
    return handleError(error)
  }
}
