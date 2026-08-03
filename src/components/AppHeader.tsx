'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useTripData } from '@/hooks/useTripData'
import { api } from '@/lib/api'

/** Cabeçalho com o nome da viagem e o botão de sair (RF-005-15). */
export function AppHeader() {
  const { trip } = useTripData()
  const router = useRouter()
  const [leaving, setLeaving] = useState(false)

  async function handleLogout() {
    setLeaving(true)
    try {
      await api.logout()
      router.replace('/login')
    } finally {
      setLeaving(false)
    }
  }

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
      <span className="truncate font-semibold text-slate-800">
        {trip?.name ?? 'Divisor de Gastos'}
      </span>
      <button
        type="button"
        onClick={handleLogout}
        disabled={leaving}
        className="shrink-0 text-sm font-medium text-slate-500 hover:text-slate-800"
      >
        Sair
      </button>
    </header>
  )
}
