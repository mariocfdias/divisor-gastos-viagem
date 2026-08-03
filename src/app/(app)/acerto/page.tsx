'use client'

import { Money } from '@/components/Money'
import { EmptyState, ErrorBanner, LoadingState, PageTitle } from '@/components/ui'
import { totalToTransfer } from '@/domain/settlement'
import { useTripData } from '@/hooks/useTripData'

/** Quem paga quanto para quem (spec 004). */
export default function AcertoPage() {
  const { summary, participants, expenses, loading, error } = useTripData()
  const { transfers } = summary

  if (loading) return <LoadingState />

  return (
    <>
      <PageTitle>Acerto</PageTitle>
      {error && <ErrorBanner message={error} />}

      {participants.length === 0 || expenses.length === 0 ? (
        <EmptyState
          icon="🤝"
          title="Nada para acertar ainda"
          description="Cadastre o grupo e lance alguns gastos para ver quem paga quem."
          action={{ href: '/gastos/novo', label: 'Lançar gasto' }}
        />
      ) : transfers.length === 0 ? (
        <EmptyState
          icon="✅"
          title="Tudo certo!"
          description="Ninguém deve nada a ninguém. As contas da viagem estão equilibradas."
        />
      ) : (
        <>
          <p className="mb-3 px-1 text-sm text-slate-500">
            {transfers.length}{' '}
            {transfers.length === 1 ? 'transferência resolve' : 'transferências resolvem'}{' '}
            a viagem — total de <Money cents={totalToTransfer(transfers)} />.
          </p>

          <ul className="space-y-2">
            {transfers.map((transfer) => (
              <li
                key={`${transfer.fromId}-${transfer.toId}`}
                className="card flex items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-800">
                    {transfer.fromName}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    paga para {transfer.toName}
                  </p>
                </div>
                <Money
                  cents={transfer.amountCents}
                  className="shrink-0 text-lg font-semibold text-slate-900"
                />
              </li>
            ))}
          </ul>

          <p className="mt-4 px-1 text-xs text-slate-500">
            Feitas essas transferências, todo mundo fica quitado. O app ainda não registra
            os pagamentos já feitos — está previsto na spec 013.
          </p>
        </>
      )}
    </>
  )
}
