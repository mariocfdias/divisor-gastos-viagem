/**
 * Cliente HTTP do app.
 *
 * Centraliza duas coisas que não podem ficar espalhadas: a extração da
 * mensagem de erro vinda do servidor e o tratamento de 401, que leva para o
 * login (RF-006-08).
 */

import type {
  ExpenseInput,
  ParticipantInput,
  SettlementInput,
} from '@/domain/schemas'
import type { Expense, Participant, Settlement, Trip } from '@/domain/types'

export interface TripState {
  trip: Trip
  participants: Participant[]
  expenses: Expense[]
  settlements: Settlement[]
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/** No login, 401 significa "senha errada" — redirecionar apagaria o erro na cara do usuário. */
const NO_REDIRECT_ON_401 = ['/api/auth/login']

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })

  if (
    response.status === 401 &&
    typeof window !== 'undefined' &&
    !NO_REDIRECT_ON_401.includes(path)
  ) {
    const next = encodeURIComponent(window.location.pathname + window.location.search)
    window.location.href = `/login?next=${next}`
    throw new ApiError(401, 'Sessão expirada.')
  }

  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    throw new ApiError(
      response.status,
      (payload as { error?: string } | null)?.error ??
        'Não foi possível concluir a operação.',
    )
  }

  return payload as T
}

export const api = {
  getTripState: () => request<TripState>('/api/trip'),

  createParticipant: (input: ParticipantInput) =>
    request<{ participant: Participant }>('/api/participants', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateParticipant: (id: string, input: ParticipantInput) =>
    request<{ participant: Participant }>(`/api/participants/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  deleteParticipant: (id: string) =>
    request<{ ok: true }>(`/api/participants/${id}`, { method: 'DELETE' }),

  createExpense: (input: ExpenseInput) =>
    request<{ expense: Expense }>('/api/expenses', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateExpense: (id: string, input: ExpenseInput) =>
    request<{ expense: Expense }>(`/api/expenses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  deleteExpense: (id: string) =>
    request<{ ok: true }>(`/api/expenses/${id}`, { method: 'DELETE' }),

  createSettlement: (input: SettlementInput) =>
    request<{ settlement: Settlement }>('/api/settlements', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  deleteSettlement: (id: string) =>
    request<{ ok: true }>(`/api/settlements/${id}`, { method: 'DELETE' }),

  login: (password: string) =>
    request<{ ok: true }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  logout: () => request<{ ok: true }>('/api/auth/logout', { method: 'POST' }),
}
