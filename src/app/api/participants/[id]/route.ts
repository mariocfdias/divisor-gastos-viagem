import { NextResponse } from 'next/server'
import { participantInputSchema } from '@/domain/schemas'
import { handleError, parseBody } from '@/server/http'
import {
  deleteParticipant,
  getOrCreateDefaultTrip,
  updateParticipant,
} from '@/server/repository'

export const dynamic = 'force-dynamic'

type Params = { params: Promise<{ id: string }> }

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params
    const trip = await getOrCreateDefaultTrip()
    const input = await parseBody(request, participantInputSchema)
    return NextResponse.json({ participant: await updateParticipant(trip.id, id, input) })
  } catch (error) {
    return handleError(error)
  }
}

/** Recusa com 409 se a pessoa tiver vínculo com gastos (RF-001-07). */
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params
    const trip = await getOrCreateDefaultTrip()
    await deleteParticipant(trip.id, id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    return handleError(error)
  }
}
