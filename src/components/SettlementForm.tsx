'use client'

/**
 * Registro de um pagamento avulso (RF-013-05).
 *
 * Existe para o que a sugestão não cobre: alguém adiantou dinheiro no meio da
 * viagem, ou pagou um valor redondo diferente do calculado. Por isso o valor é
 * livre — inclusive maior que a dívida.
 */

import { useState } from 'react'
import { parseAmount } from '@/domain/money'
import type { SettlementInput } from '@/domain/schemas'
import type { Participant } from '@/domain/types'
import { fromDateTimeLocalValue, nowAsDateTimeLocal } from '@/lib/date'
import { ErrorBanner } from './ui'

export function SettlementForm({
  participants,
  onSubmit,
  onCancel,
}: {
  participants: Participant[]
  onSubmit: (input: SettlementInput) => Promise<void>
  onCancel: () => void
}) {
  const [fromParticipantId, setFromParticipantId] = useState(participants[0]?.id ?? '')
  const [toParticipantId, setToParticipantId] = useState(participants[1]?.id ?? '')
  const [amount, setAmount] = useState('')
  const [paidAt, setPaidAt] = useState(nowAsDateTimeLocal())
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)

    const amountCents = parseAmount(amount)
    if (amountCents === null) {
      setError('Informe um valor válido, como 120,50.')
      return
    }
    if (amountCents <= 0) {
      setError('O valor deve ser maior que zero.')
      return
    }
    if (fromParticipantId === toParticipantId) {
      setError('Quem paga e quem recebe precisam ser pessoas diferentes.')
      return
    }

    setSubmitting(true)
    try {
      await onSubmit({
        fromParticipantId,
        toParticipantId,
        amountCents,
        paidAt: fromDateTimeLocalValue(paidAt),
        note: null,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível registrar.')
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-4">
      <h2 className="font-semibold text-slate-800">Registrar pagamento</h2>

      <div>
        <label htmlFor="from" className="field-label">
          Quem pagou
        </label>
        <select
          id="from"
          className="field"
          value={fromParticipantId}
          onChange={(event) => setFromParticipantId(event.target.value)}
          required
        >
          {participants.map((participant) => (
            <option key={participant.id} value={participant.id}>
              {participant.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="to" className="field-label">
          Quem recebeu
        </label>
        <select
          id="to"
          className="field"
          value={toParticipantId}
          onChange={(event) => setToParticipantId(event.target.value)}
          required
        >
          {participants.map((participant) => (
            <option key={participant.id} value={participant.id}>
              {participant.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="settlementAmount" className="field-label">
          Quanto
        </label>
        <input
          id="settlementAmount"
          className="field text-lg font-semibold"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          inputMode="decimal"
          placeholder="0,00"
          required
          autoFocus
        />
      </div>

      <div>
        <label htmlFor="paidAt" className="field-label">
          Quando
        </label>
        <input
          id="paidAt"
          type="datetime-local"
          className="field"
          value={paidAt}
          onChange={(event) => setPaidAt(event.target.value)}
          required
        />
      </div>

      {error && <ErrorBanner message={error} />}

      <div className="flex gap-3">
        <button type="button" className="btn-secondary flex-1" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="btn-primary flex-1" disabled={submitting}>
          {submitting ? 'Salvando…' : 'Registrar'}
        </button>
      </div>
    </form>
  )
}
