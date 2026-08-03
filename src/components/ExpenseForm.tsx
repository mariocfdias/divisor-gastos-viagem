'use client'

/**
 * Formulário de gasto (spec 002).
 *
 * Tudo tem padrão sensato — data/hora = agora, rateio = todo mundo — porque o
 * gasto é lançado em pé, com uma mão, na fila do restaurante. Cada campo a
 * mais para preencher é uma chance de o gasto nunca ser registrado.
 */

import { useMemo, useState } from 'react'
import { formatCents, parseAmount } from '@/domain/money'
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from '@/domain/types'
import type { Expense, Participant, PaymentMethod } from '@/domain/types'
import type { ExpenseInput } from '@/domain/schemas'
import { fromDateTimeLocalValue, nowAsDateTimeLocal, toDateTimeLocalValue } from '@/lib/date'
import { formatCentsForInput } from '@/domain/money'
import { ErrorBanner } from './ui'

export interface ExpenseFormProps {
  participants: Participant[]
  expense?: Expense
  submitLabel: string
  onSubmit: (input: ExpenseInput) => Promise<void>
  onCancel: () => void
}

export function ExpenseForm({
  participants,
  expense,
  submitLabel,
  onSubmit,
  onCancel,
}: ExpenseFormProps) {
  const [description, setDescription] = useState(expense?.description ?? '')
  const [amount, setAmount] = useState(
    expense ? formatCentsForInput(expense.amountCents) : '',
  )
  const [payerId, setPayerId] = useState(expense?.payerId ?? participants[0]?.id ?? '')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    expense?.paymentMethod ?? 'pix',
  )
  const [occurredAt, setOccurredAt] = useState(
    // Novo gasto começa com o momento atual (RF-002-02).
    expense ? toDateTimeLocalValue(expense.occurredAt) : nowAsDateTimeLocal(),
  )
  // Todo mundo entra no rateio por padrão (RF-002-04).
  const [shareIds, setShareIds] = useState<string[]>(
    expense?.shareIds ?? participants.map((p) => p.id),
  )
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const amountCents = useMemo(() => parseAmount(amount), [amount])

  /** Prévia da cota: mostra na hora o efeito de marcar ou desmarcar alguém. */
  const preview = useMemo(() => {
    if (!amountCents || amountCents <= 0 || shareIds.length === 0) return null
    return Math.floor(amountCents / shareIds.length)
  }, [amountCents, shareIds.length])

  function toggleShare(id: string) {
    setShareIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)

    if (amountCents === null) {
      setError('Informe um valor válido, como 120,50.')
      return
    }
    if (amountCents <= 0) {
      setError('O valor deve ser maior que zero.')
      return
    }
    if (shareIds.length === 0) {
      setError('Selecione ao menos uma pessoa para dividir o gasto.')
      return
    }

    setSubmitting(true)
    try {
      await onSubmit({
        description,
        amountCents,
        payerId,
        paymentMethod,
        occurredAt: fromDateTimeLocalValue(occurredAt),
        notes: null,
        shareIds,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar o gasto.')
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="card space-y-4">
        <div>
          <label htmlFor="description" className="field-label">
            O que foi?
          </label>
          <input
            id="description"
            className="field"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Jantar, gasolina, hospedagem…"
            maxLength={120}
            required
            autoFocus={!expense}
          />
        </div>

        <div>
          <label htmlFor="amount" className="field-label">
            Quanto custou?
          </label>
          <input
            id="amount"
            className="field text-lg font-semibold"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            // inputMode decimal abre o teclado numérico no celular (RF-002-08).
            inputMode="decimal"
            placeholder="0,00"
            required
          />
        </div>

        <div>
          <label htmlFor="payer" className="field-label">
            Quem pagou?
          </label>
          <select
            id="payer"
            className="field"
            value={payerId}
            onChange={(event) => setPayerId(event.target.value)}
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
          <span className="field-label">Tipo de pagamento</span>
          <div className="flex flex-wrap gap-2">
            {PAYMENT_METHODS.map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => setPaymentMethod(method)}
                aria-pressed={paymentMethod === method}
                className={paymentMethod === method ? 'chip-on' : 'chip-off'}
              >
                {PAYMENT_METHOD_LABELS[method]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="occurredAt" className="field-label">
            Quando?
          </label>
          <input
            id="occurredAt"
            type="datetime-local"
            className="field"
            value={occurredAt}
            onChange={(event) => setOccurredAt(event.target.value)}
            required
          />
        </div>
      </div>

      <div className="card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="field-label mb-0">Dividir entre</span>
          <div className="flex gap-2 text-sm">
            <button
              type="button"
              className="font-medium text-brand-600"
              onClick={() => setShareIds(participants.map((p) => p.id))}
            >
              Todos
            </button>
            <span className="text-slate-300">|</span>
            <button
              type="button"
              className="font-medium text-slate-500"
              onClick={() => setShareIds([])}
            >
              Ninguém
            </button>
          </div>
        </div>

        <ul className="space-y-1">
          {participants.map((participant) => {
            const checked = shareIds.includes(participant.id)
            return (
              <li key={participant.id}>
                <label className="flex touch-target cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    className="h-5 w-5 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                    checked={checked}
                    onChange={() => toggleShare(participant.id)}
                  />
                  <span className="flex-1 truncate text-slate-800">
                    {participant.name}
                  </span>
                  {checked && preview !== null && (
                    <span className="shrink-0 text-sm text-slate-500">
                      ~{formatCents(preview)}
                    </span>
                  )}
                </label>
              </li>
            )
          })}
        </ul>

        <p className="text-xs text-slate-500">
          {shareIds.length === 0
            ? 'Selecione ao menos uma pessoa.'
            : `Dividido entre ${shareIds.length} ${
                shareIds.length === 1 ? 'pessoa' : 'pessoas'
              }. Sobras de centavo são distribuídas automaticamente.`}
        </p>
      </div>

      {error && <ErrorBanner message={error} />}

      <div className="flex gap-3">
        <button type="button" className="btn-secondary flex-1" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="btn-primary flex-1" disabled={submitting}>
          {submitting ? 'Salvando…' : submitLabel}
        </button>
      </div>
    </form>
  )
}
