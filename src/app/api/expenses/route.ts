import { NextResponse } from 'next/server'
import { expenseInputSchema } from '@/domain/schemas'
import { handleError, parseBody } from '@/server/http'
import { createExpense, getOrCreateDefaultTrip, listExpenses } from '@/server/repository'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const trip = await getOrCreateDefaultTrip()
    return NextResponse.json({ expenses: await listExpenses(trip.id) })
  } catch (error) {
    return handleError(error)
  }
}

export async function POST(request: Request) {
  try {
    const trip = await getOrCreateDefaultTrip()
    const input = await parseBody(request, expenseInputSchema)
    const expense = await createExpense(trip.id, input)
    return NextResponse.json({ expense }, { status: 201 })
  } catch (error) {
    return handleError(error)
  }
}
