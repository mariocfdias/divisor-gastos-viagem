'use client'

/**
 * Estado da viagem, compartilhado por todas as telas (spec 006).
 *
 * Um provider único evita que cada tela faça sua própria requisição e mostre
 * dados de instantes diferentes. A fonte da verdade é sempre o servidor; o que
 * fica aqui é um cache descartável da última resposta.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { computeTripSummary } from '@/domain/summary'
import type {
  Expense,
  Participant,
  Settlement,
  Trip,
  TripSummary,
} from '@/domain/types'
import { api, type TripState } from '@/lib/api'

/** Intervalo de recarga com a aba visível (RF-006-03). */
const POLL_INTERVAL_MS = 30_000

interface TripContextValue {
  trip: Trip | null
  participants: Participant[]
  expenses: Expense[]
  settlements: Settlement[]
  summary: TripSummary
  /** Só na primeira carga: recargas seguintes são silenciosas (RF-006-05). */
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
}

const TripContext = createContext<TripContextValue | null>(null)

const EMPTY_SUMMARY: TripSummary = {
  totalCents: 0,
  averagePerParticipantCents: 0,
  balances: [],
  transfers: [],
  settledCents: 0,
  remainingCents: 0,
}

export function TripProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<TripState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const loadedOnce = useRef(false)

  const refresh = useCallback(async () => {
    try {
      setState(await api.getTripState())
      setError(null)
    } catch (err) {
      // Falha numa recarga automática não pode limpar o que já está na tela
      // (RF-006-07): o estado anterior continua visível.
      setError(err instanceof Error ? err.message : 'Falha ao carregar os dados.')
    } finally {
      loadedOnce.current = true
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // Recarrega ao voltar para o app — no celular, é o gatilho que mais importa
  // (RF-006-02), e pausa o polling com a aba oculta (RF-006-04).
  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }

    window.addEventListener('focus', refreshIfVisible)
    document.addEventListener('visibilitychange', refreshIfVisible)
    const interval = setInterval(refreshIfVisible, POLL_INTERVAL_MS)

    return () => {
      window.removeEventListener('focus', refreshIfVisible)
      document.removeEventListener('visibilitychange', refreshIfVisible)
      clearInterval(interval)
    }
  }, [refresh])

  const value = useMemo<TripContextValue>(() => {
    const participants = state?.participants ?? []
    const expenses = state?.expenses ?? []
    const settlements = state?.settlements ?? []
    return {
      trip: state?.trip ?? null,
      participants,
      expenses,
      settlements,
      summary: state
        ? computeTripSummary(participants, expenses, settlements)
        : EMPTY_SUMMARY,
      loading: loading && !loadedOnce.current,
      error,
      refresh,
    }
  }, [state, loading, error, refresh])

  return <TripContext.Provider value={value}>{children}</TripContext.Provider>
}

export function useTripData(): TripContextValue {
  const context = useContext(TripContext)
  if (!context) {
    throw new Error('useTripData precisa estar dentro de <TripProvider>')
  }
  return context
}
