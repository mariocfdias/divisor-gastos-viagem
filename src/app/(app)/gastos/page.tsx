'use client'

import Link from 'next/link'
import { useMemo } from 'react'
import { Money } from '@/components/Money'
import { PAYMENT_METHOD_LABELS, type Expense } from '@/domain/types'
import { dayKey, formatDayHeading, formatTime } from '@/lib/date'
import { EmptyState, ErrorBanner, LoadingState, PageTitle } from '@/components/ui'
import { useTripData } from '@/hooks/useTripData'

interface DayGroup {
  key: string
  heading: string
  totalCents: number
  expenses: Expense[]
}

/** Agrupa por dia local, preservando a ordem cronológica decrescente (RF-002-09). */
function groupByDay(expenses: Expense[]): DayGroup[] {
  const groups = new Map<string, DayGroup>()

  for (const expense of expenses) {
    const key = dayKey(expense.occurredAt)
    const group = groups.get(key)
    if (group) {
      group.expenses.push(expense)
      group.totalCents += expense.amountCents
    } else {
      groups.set(key, {
        key,
        heading: formatDayHeading(expense.occurredAt),
        totalCents: expense.amountCents,
        expenses: [expense],
      })
    }
  }

  return [...groups.values()]
}

export default function GastosPage() {
  const { expenses, participants, loading, error } = useTripData()

  const nameById = useMemo(
    () => new Map(participants.map((p) => [p.id, p.name])),
    [participants],
  )
  const groups = useMemo(() => groupByDay(expenses), [expenses])

  if (loading) return <LoadingState />

  return (
    <>
      <PageTitle
        action={
          participants.length > 0 ? (
            <Link href="/gastos/novo" className="btn-primary px-4 py-2 text-sm">
              + Gasto
            </Link>
          ) : undefined
        }
      >
        Gastos
      </PageTitle>

      {error && <ErrorBanner message={error} />}

      {participants.length === 0 ? (
        <EmptyState
          icon="👥"
          title="Cadastre o grupo primeiro"
          description="Não dá para dividir um gasto sem saber entre quem. Comece pelas pessoas."
          action={{ href: '/pessoas', label: 'Cadastrar pessoas' }}
        />
      ) : expenses.length === 0 ? (
        <EmptyState
          icon="🧾"
          title="Nenhum gasto ainda"
          description="Lance o primeiro gasto da viagem e o app cuida da divisão."
          action={{ href: '/gastos/novo', label: 'Lançar gasto' }}
        />
      ) : (
        <div className="space-y-5">
          {groups.map((group) => (
            <section key={group.key}>
              <div className="mb-2 flex items-baseline justify-between px-1">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                  {group.heading}
                </h2>
                <span className="text-sm font-medium text-slate-500">
                  <Money cents={group.totalCents} />
                </span>
              </div>

              <ul className="space-y-2">
                {group.expenses.map((expense) => (
                  <li key={expense.id}>
                    <Link
                      href={`/gastos/${expense.id}`}
                      className="card flex touch-target items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-800">
                          {expense.description}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {nameById.get(expense.payerId) ?? 'Alguém'} pagou ·{' '}
                          {PAYMENT_METHOD_LABELS[expense.paymentMethod]} ·{' '}
                          {formatTime(expense.occurredAt)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <Money cents={expense.amountCents} className="font-semibold" />
                        <p className="text-xs text-slate-500">
                          ÷ {expense.shareIds.length}{' '}
                          {expense.shareIds.length === 1 ? 'pessoa' : 'pessoas'}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
