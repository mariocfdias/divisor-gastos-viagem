'use client'

import Link from 'next/link'
import { Money } from '@/components/Money'
import { EmptyState, ErrorBanner, LoadingState, PageTitle } from '@/components/ui'
import { useTripData } from '@/hooks/useTripData'

/** Resumo da viagem: total, média e saldo de cada pessoa (spec 003). */
export default function ResumoPage() {
  const { participants, expenses, summary, loading, error } = useTripData()

  if (loading) return <LoadingState />

  return (
    <>
      <PageTitle>Resumo</PageTitle>
      {error && <ErrorBanner message={error} />}

      <section className="card mb-4">
        <p className="text-sm text-slate-500">Total da viagem</p>
        <p className="text-3xl font-bold text-slate-900">
          <Money cents={summary.totalCents} />
        </p>
        <p className="mt-1 text-sm text-slate-500">
          {participants.length}{' '}
          {participants.length === 1 ? 'pessoa' : 'pessoas'} · média de{' '}
          <Money cents={summary.averagePerParticipantCents} /> cada
        </p>
      </section>

      {participants.length === 0 ? (
        <EmptyState
          icon="👥"
          title="Comece pelo grupo"
          description="Cadastre quem vai participar da divisão para poder lançar os gastos."
          action={{ href: '/pessoas', label: 'Cadastrar pessoas' }}
        />
      ) : (
        <section className="space-y-2">
          <h2 className="px-1 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Saldos
          </h2>
          {summary.balances.map((balance) => (
            <div
              key={balance.participantId}
              className="card flex items-center justify-between gap-3 py-3"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-800">{balance.name}</p>
                <p className="text-xs text-slate-500">
                  pagou <Money cents={balance.paidCents} /> · deve{' '}
                  <Money cents={balance.owedCents} />
                </p>
                {/* Só aparece para quem tem acerto registrado, para não poluir
                    a linha de quem não tem (spec 013). Em cinza, como a linha
                    de cima: neste app a cor significa direção do saldo, e usar
                    verde aqui daria sinal trocado para quem está a pagar. */}
                {(balance.settlementsPaidCents > 0 ||
                  balance.settlementsReceivedCents > 0) && (
                  <p className="text-xs text-slate-500">
                    {balance.settlementsPaidCents > 0 && (
                      <>
                        acertou <Money cents={balance.settlementsPaidCents} />
                      </>
                    )}
                    {balance.settlementsPaidCents > 0 &&
                      balance.settlementsReceivedCents > 0 &&
                      ' · '}
                    {balance.settlementsReceivedCents > 0 && (
                      <>
                        recebeu <Money cents={balance.settlementsReceivedCents} />
                      </>
                    )}
                  </p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <Money
                  cents={balance.balanceCents}
                  signed
                  className="block font-semibold"
                />
                <span className="text-xs text-slate-500">
                  {balance.balanceCents > 0
                    ? 'a receber'
                    : balance.balanceCents < 0
                      ? 'a pagar'
                      : 'quitado'}
                </span>
              </div>
            </div>
          ))}
        </section>
      )}

      {participants.length > 0 && expenses.length === 0 && (
        <p className="mt-4 text-center text-sm text-slate-500">
          Nenhum gasto lançado ainda.
        </p>
      )}

      {participants.length > 0 && (
        <Link
          href="/gastos/novo"
          aria-label="Novo gasto"
          className="fixed bottom-24 right-[max(1rem,calc(50%-14rem))] z-40 flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-3xl leading-none text-white shadow-lg transition active:scale-95"
        >
          <span aria-hidden>+</span>
        </Link>
      )}
    </>
  )
}
