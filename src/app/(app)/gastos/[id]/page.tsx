'use client'

import { useParams, useRouter } from 'next/navigation'
import { useState } from 'react'
import { ExpenseForm } from '@/components/ExpenseForm'
import { ConfirmDialog, EmptyState, ErrorBanner, LoadingState, PageTitle } from '@/components/ui'
import type { ExpenseInput } from '@/domain/schemas'
import { useTripData } from '@/hooks/useTripData'
import { api } from '@/lib/api'

export default function EditarGastoPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { expenses, participants, loading, refresh } = useTripData()
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const expense = expenses.find((item) => item.id === id)

  if (loading) return <LoadingState />

  if (!expense) {
    return (
      <EmptyState
        icon="🔍"
        title="Gasto não encontrado"
        description="Ele pode ter sido excluído por outra pessoa do grupo."
        action={{ href: '/gastos', label: 'Voltar para os gastos' }}
      />
    )
  }

  async function handleSubmit(input: ExpenseInput) {
    await api.updateExpense(id, input)
    await refresh()
    router.push('/gastos')
  }

  async function handleDelete() {
    setDeleting(true)
    setError(null)
    try {
      await api.deleteExpense(id)
      await refresh()
      router.push('/gastos')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível excluir o gasto.')
      setDeleting(false)
      setConfirming(false)
    }
  }

  return (
    <>
      <PageTitle>Editar gasto</PageTitle>

      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} />
        </div>
      )}

      <ExpenseForm
        participants={participants}
        expense={expense}
        submitLabel="Salvar"
        onSubmit={handleSubmit}
        onCancel={() => router.back()}
      />

      <button
        type="button"
        className="btn-secondary mt-3 w-full text-rose-600"
        onClick={() => setConfirming(true)}
      >
        Excluir gasto
      </button>

      <ConfirmDialog
        open={confirming}
        title="Excluir este gasto?"
        description={`"${expense.description}" será removido e deixará de contar nos saldos. Não dá para desfazer.`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirming(false)}
      />
    </>
  )
}
