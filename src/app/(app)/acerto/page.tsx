'use client'

import { useMemo, useState } from 'react'
import { Money } from '@/components/Money'
import { SettlementForm } from '@/components/SettlementForm'
import { ConfirmDialog, EmptyState, ErrorBanner, LoadingState, PageTitle } from '@/components/ui'
import { formatCents } from '@/domain/money'
import type { SettlementInput } from '@/domain/schemas'
import type { Settlement, Transfer } from '@/domain/types'
import { formatDayHeading, formatTime } from '@/lib/date'
import { useTripData } from '@/hooks/useTripData'
import { api } from '@/lib/api'

/** Quem paga quanto para quem, e o que já foi pago (specs 004 e 013). */
export default function AcertoPage() {
  const { summary, participants, expenses, settlements, loading, error, refresh } =
    useTripData()
  const { transfers, settledCents, remainingCents } = summary

  const [registering, setRegistering] = useState(false)
  const [confirmingTransfer, setConfirmingTransfer] = useState<Transfer | null>(null)
  const [removing, setRemoving] = useState<Settlement | null>(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const nameById = useMemo(
    () => new Map(participants.map((p) => [p.id, p.name])),
    [participants],
  )

  // O total do acerto é o que já foi quitado mais o que ainda falta. Não é uma
  // constante: lançar um gasto novo aumenta o denominador, e é isso mesmo que
  // deve acontecer.
  const totalCents = settledCents + remainingCents
  const progresso = totalCents > 0 ? Math.round((settledCents / totalCents) * 100) : 0

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setActionError(null)
    try {
      await action()
      await refresh()
      setConfirmingTransfer(null)
      setRemoving(null)
      setRegistering(false)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Não foi possível concluir.')
      setConfirmingTransfer(null)
      setRemoving(null)
    } finally {
      setBusy(false)
    }
  }

  /** Marcar como pago registra o valor exato sugerido (RF-013-01, RF-013-02). */
  const marcarComoPago = (transfer: Transfer) =>
    run(() =>
      api.createSettlement({
        fromParticipantId: transfer.fromId,
        toParticipantId: transfer.toId,
        amountCents: transfer.amountCents,
        paidAt: new Date().toISOString(),
        note: null,
      }),
    )

  const registrarAvulso = (input: SettlementInput) =>
    run(() => api.createSettlement(input))

  if (loading) return <LoadingState />

  const semDados = participants.length === 0 || (expenses.length === 0 && settlements.length === 0)

  return (
    <>
      <PageTitle>Acerto</PageTitle>
      {error && <ErrorBanner message={error} />}
      {actionError && (
        <div className="mb-4">
          <ErrorBanner message={actionError} />
        </div>
      )}

      {semDados ? (
        <EmptyState
          icon="🤝"
          title="Nada para acertar ainda"
          description="Cadastre o grupo e lance alguns gastos para ver quem paga quem."
          action={{ href: '/gastos/novo', label: 'Lançar gasto' }}
        />
      ) : (
        <div className="space-y-5">
          {/* Progresso do acerto (RF-013-08). */}
          {totalCents > 0 && (
            <section className="card">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <span className="text-sm text-slate-500">
                  <Money cents={settledCents} /> de <Money cents={totalCents} /> quitados
                </span>
                <span className="text-sm font-semibold text-slate-700">{progresso}%</span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-slate-200"
                role="progressbar"
                aria-valuenow={progresso}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progresso do acerto"
              >
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${progresso}%` }}
                />
              </div>
            </section>
          )}

          {/* O que ainda falta transferir. */}
          {transfers.length === 0 ? (
            <EmptyState
              icon="✅"
              title="Tudo certo!"
              description={
                settledCents > 0
                  ? 'Todos os pagamentos foram feitos. Ninguém deve mais nada.'
                  : 'Ninguém deve nada a ninguém. As contas da viagem estão equilibradas.'
              }
            />
          ) : (
            <section>
              <h2 className="mb-2 px-1 text-sm font-semibold uppercase tracking-wide text-slate-500">
                Falta transferir
              </h2>
              <ul className="space-y-2">
                {transfers.map((transfer) => (
                  <li key={`${transfer.fromId}-${transfer.toId}`} className="card py-3">
                    <div className="flex items-center justify-between gap-3">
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
                    </div>
                    <button
                      type="button"
                      className="btn-secondary mt-3 w-full py-2 text-sm text-emerald-700"
                      onClick={() => setConfirmingTransfer(transfer)}
                    >
                      Já pagou
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Pagamento avulso (RF-013-05). */}
          {registering ? (
            <SettlementForm
              participants={participants}
              onSubmit={registrarAvulso}
              onCancel={() => setRegistering(false)}
            />
          ) : (
            participants.length >= 2 && (
              <button
                type="button"
                className="btn-secondary w-full"
                onClick={() => setRegistering(true)}
              >
                Registrar outro pagamento
              </button>
            )
          )}

          {/* Histórico (RF-013-06, RF-013-07). */}
          {settlements.length > 0 && (
            <section>
              <h2 className="mb-2 px-1 text-sm font-semibold uppercase tracking-wide text-slate-500">
                Pagamentos registrados
              </h2>
              <ul className="space-y-2">
                {settlements.map((settlement) => (
                  <li
                    key={settlement.id}
                    className="card flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm text-slate-800">
                        <span className="font-medium">
                          {nameById.get(settlement.fromParticipantId) ?? 'Alguém'}
                        </span>{' '}
                        pagou{' '}
                        <span className="font-medium">
                          {nameById.get(settlement.toParticipantId) ?? 'alguém'}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDayHeading(settlement.paidAt)} ·{' '}
                        {formatTime(settlement.paidAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Money
                        cents={settlement.amountCents}
                        className="font-semibold text-emerald-700"
                      />
                      <button
                        type="button"
                        className="touch-target px-2 text-slate-400 hover:text-rose-600"
                        onClick={() => setRemoving(settlement)}
                        aria-label="Excluir pagamento"
                      >
                        🗑️
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmingTransfer !== null}
        title="Confirmar pagamento?"
        description={
          confirmingTransfer
            ? `Registrar que ${confirmingTransfer.fromName} pagou ` +
              `${formatCents(confirmingTransfer.amountCents)} para ${confirmingTransfer.toName}.`
            : ''
        }
        confirmLabel="Confirmar"
        busy={busy}
        onConfirm={() => confirmingTransfer && marcarComoPago(confirmingTransfer)}
        onCancel={() => setConfirmingTransfer(null)}
      />

      <ConfirmDialog
        open={removing !== null}
        title="Excluir este pagamento?"
        description="Os saldos voltam a considerar essa dívida como não quitada."
        busy={busy}
        onConfirm={() => removing && run(() => api.deleteSettlement(removing.id))}
        onCancel={() => setRemoving(null)}
      />
    </>
  )
}
