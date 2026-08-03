import { NextResponse } from 'next/server'
import { handleError } from '@/server/http'
import { deleteSettlement, getOrCreateDefaultTrip } from '@/server/repository'

export const dynamic = 'force-dynamic'

type Params = { params: Promise<{ id: string }> }

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params
    const trip = await getOrCreateDefaultTrip()
    await deleteSettlement(trip.id, id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    return handleError(error)
  }
}
