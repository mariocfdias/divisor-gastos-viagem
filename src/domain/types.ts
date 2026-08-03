/**
 * Tipos do domínio. Ver specs/000-visao-geral.md.
 *
 * Todo valor monetário é um inteiro de centavos (ADR-001). Nunca float.
 */

export const PAYMENT_METHODS = [
  'dinheiro',
  'pix',
  'credito',
  'debito',
  'transferencia',
  'outro',
] as const

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  dinheiro: 'Dinheiro',
  pix: 'PIX',
  credito: 'Crédito',
  debito: 'Débito',
  transferencia: 'Transferência',
  outro: 'Outro',
}

export interface Trip {
  id: string
  name: string
  currency: string
  createdAt: string
}

export interface Participant {
  id: string
  tripId: string
  name: string
  createdAt: string
}

export interface Expense {
  id: string
  tripId: string
  description: string
  amountCents: number
  payerId: string
  paymentMethod: PaymentMethod
  /** ISO-8601. Padrão: momento da criação (RF-002-02). */
  occurredAt: string
  notes: string | null
  /** Ids dos participantes entre os quais o gasto é dividido (RF-002-04). */
  shareIds: string[]
  createdAt: string
  updatedAt: string
}

/** Saldo de um participante (RF-003-03). */
export interface Balance {
  participantId: string
  name: string
  /** Total dos gastos que essa pessoa pagou. */
  paidCents: number
  /** Soma das cotas dessa pessoa nos rateios de que participa. */
  owedCents: number
  /** paidCents - owedCents. Positivo = tem a receber. */
  balanceCents: number
}

/** Uma transferência do acerto final (RF-004-02). */
export interface Transfer {
  fromId: string
  fromName: string
  toId: string
  toName: string
  amountCents: number
}

/** Tudo que as telas precisam, derivado de participantes + gastos. */
export interface TripSummary {
  totalCents: number
  averagePerParticipantCents: number
  balances: Balance[]
  transfers: Transfer[]
}
