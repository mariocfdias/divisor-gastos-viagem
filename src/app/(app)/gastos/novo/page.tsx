'use client'

import { useRouter } from 'next/navigation'
import { ExpenseForm } from '@/components/ExpenseForm'
import { EmptyState, LoadingState, PageTitle } from '@/components/ui'
import type { ExpenseInput } from '@/domain/schemas'
import { useTripData } from '@/hooks/useTripData'
import { api } from '@/lib/api'

export default function NovoGastoPage() {
  const { participants, loading, refresh } = useTripData()
  const router = useRouter()

  if (loading) return <LoadingState />

  // Sem participantes não há como dividir: direciona em vez de deixar o
  // formulário quebrado (RF-002-15).
  if (participants.length === 0) {
    return (
      <EmptyState
        icon="👥"
        title="Cadastre o grupo primeiro"
        description="Não dá para dividir um gasto sem saber entre quem."
        action={{ href: '/pessoas', label: 'Cadastrar pessoas' }}
      />
    )
  }

  async function handleSubmit(input: ExpenseInput) {
    await api.createExpense(input)
    await refresh()
    router.push('/gastos')
  }

  return (
    <>
      <PageTitle>Novo gasto</PageTitle>
      <ExpenseForm
        participants={participants}
        submitLabel="Salvar"
        onSubmit={handleSubmit}
        onCancel={() => router.back()}
      />
    </>
  )
}
