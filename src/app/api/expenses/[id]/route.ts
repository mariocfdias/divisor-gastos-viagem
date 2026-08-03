import { NextResponse } from 'next/server'
import { expenseInputSchema } from '@/domain/schemas'
import { handleError, parseBody } from '@/server/http'
import {
  deleteExpense,
  getExpense,
  getOrCreateDefaultTrip,
  updateExpense,
} from '@/server/repository'

export const dynamic = 'force-dynamic'

type Params = { params: Promise<{ id: string }> }

export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params
    const trip = await getOrCreateDefaultTrip()
    return NextResponse.json({ expense: await getExpense(trip.id, id) })
  } catch (error) {
    return handleError(error)
  }
}

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params
    const trip = await getOrCreateDefaultTrip()
    const input = await parseBody(request, expenseInputSchema)
    return NextResponse.json({ expense: await updateExpense(trip.id, id, input) })
  } catch (error) {
    return handleError(error)
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params
    const trip = await getOrCreateDefaultTrip()
    await deleteExpense(trip.id, id)
    return NextResponse.json({ ok: true })
  } catch (error) {
    return handleError(error)
  }
}
