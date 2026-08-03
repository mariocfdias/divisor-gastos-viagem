'use client'

import { useMemo, useState } from 'react'
import { Money } from '@/components/Money'
import { ConfirmDialog, EmptyState, ErrorBanner, LoadingState, PageTitle } from '@/components/ui'
import type { Participant } from '@/domain/types'
import { useTripData } from '@/hooks/useTripData'
import { api } from '@/lib/api'

export default function PessoasPage() {
  const { participants, summary, loading, error, refresh } = useTripData()
  const [name, setName] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState<Participant | null>(null)
  const [editingName, setEditingName] = useState('')
  const [removing, setRemoving] = useState<Participant | null>(null)
  const [busy, setBusy] = useState(false)

  const paidById = useMemo(
    () => new Map(summary.balances.map((b) => [b.participantId, b.paidCents])),
    [summary.balances],
  )

  async function handleAdd(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setFormError(null)
    try {
      await api.createParticipant({ name })
      setName('')
      await refresh()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Não foi possível cadastrar.')
    } finally {
      setSaving(false)
    }
  }

  async function handleRename(event: React.FormEvent) {
    event.preventDefault()
    if (!editing) return
    setBusy(true)
    setFormError(null)
    try {
      await api.updateParticipant(editing.id, { name: editingName })
      setEditing(null)
      await refresh()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Não foi possível renomear.')
    } finally {
      setBusy(false)
    }
  }

  /** A recusa por vínculo (RF-001-07) chega como 409 e é exibida ao usuário. */
  async function handleRemove() {
    if (!removing) return
    setBusy(true)
    setFormError(null)
    try {
      await api.deleteParticipant(removing.id)
      setRemoving(null)
      await refresh()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Não foi possível remover.')
      setRemoving(null)
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState />

  return (
    <>
      <PageTitle>Pessoas</PageTitle>
      {error && <ErrorBanner message={error} />}

      <form onSubmit={handleAdd} className="card mb-4 flex gap-2">
        <input
          className="field flex-1"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Nome da pessoa"
          maxLength={60}
          required
          aria-label="Nome da pessoa"
        />
        <button type="submit" className="btn-primary px-5" disabled={saving}>
          {saving ? '…' : 'Add'}
        </button>
      </form>

      {formError && (
        <div className="mb-4">
          <ErrorBanner message={formError} />
        </div>
      )}

      {participants.length === 0 ? (
        <EmptyState
          icon="👥"
          title="Ninguém por aqui ainda"
          description="Cadastre quem vai participar da divisão dos gastos da viagem."
        />
      ) : (
        <ul className="space-y-2">
          {participants.map((participant) => (
            <li key={participant.id} className="card flex items-center gap-3 py-3">
              {editing?.id === participant.id ? (
                <form onSubmit={handleRename} className="flex flex-1 gap-2">
                  <input
                    className="field flex-1"
                    value={editingName}
                    onChange={(event) => setEditingName(event.target.value)}
                    maxLength={60}
                    required
                    autoFocus
                    aria-label={`Novo nome para ${participant.name}`}
                  />
                  <button type="submit" className="btn-primary px-4" disabled={busy}>
                    OK
                  </button>
                  <button
                    type="button"
                    className="btn-secondary px-3"
                    onClick={() => setEditing(null)}
                  >
                    ✕
                  </button>
                </form>
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-slate-800">
                      {participant.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      pagou <Money cents={paidById.get(participant.id) ?? 0} />
                    </p>
                  </div>
                  <button
                    type="button"
                    className="touch-target px-2 text-slate-500 hover:text-slate-800"
                    onClick={() => {
                      setEditing(participant)
                      setEditingName(participant.name)
                    }}
                    aria-label={`Renomear ${participant.name}`}
                  >
                    ✏️
                  </button>
                  <button
                    type="button"
                    className="touch-target px-2 text-slate-500 hover:text-rose-600"
                    onClick={() => setRemoving(participant)}
                    aria-label={`Remover ${participant.name}`}
                  >
                    🗑️
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={removing !== null}
        title={`Remover ${removing?.name ?? ''}?`}
        description="Só é possível remover quem não pagou nem participa do rateio de nenhum gasto."
        confirmLabel="Remover"
        busy={busy}
        onConfirm={handleRemove}
        onCancel={() => setRemoving(null)}
      />
    </>
  )
}
