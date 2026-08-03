/**
 * Validação compartilhada entre o formulário (client) e os Route Handlers
 * (server). Uma única definição para os dois lados: o que o servidor recusa é
 * exatamente o que o formulário impede.
 */

import { z } from 'zod'
import { MAX_AMOUNT_CENTS } from './money'
import { PAYMENT_METHODS } from './types'

/** Normaliza o nome: apara as pontas e colapsa espaços internos (RF-001-05). */
export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

const nameSchema = z
  .string()
  .transform(normalizeName)
  .pipe(
    z
      .string()
      .min(1, 'Informe o nome')
      .max(60, 'O nome deve ter no máximo 60 caracteres'),
  )

const descriptionSchema = z
  .string()
  .transform(normalizeName)
  .pipe(
    z
      .string()
      .min(1, 'Informe a descrição do gasto')
      .max(120, 'A descrição deve ter no máximo 120 caracteres'),
  )

const amountCentsSchema = z
  .number({ invalid_type_error: 'Informe um valor válido' })
  .int('O valor deve estar em centavos inteiros')
  .positive('O valor deve ser maior que zero')
  .max(MAX_AMOUNT_CENTS, 'Valor acima do limite permitido')

const isoDateSchema = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Data/hora inválida')

export const participantInputSchema = z.object({
  name: nameSchema,
})

export const expenseInputSchema = z.object({
  description: descriptionSchema,
  amountCents: amountCentsSchema,
  payerId: z.string().min(1, 'Informe quem pagou'),
  paymentMethod: z.enum(PAYMENT_METHODS, {
    errorMap: () => ({ message: 'Informe o tipo de pagamento' }),
  }),
  occurredAt: isoDateSchema,
  // `default(null)` mantém a chave obrigatória na saída: quem consome recebe
  // sempre `string | null`, nunca `undefined`.
  notes: z
    .string()
    .max(500)
    .nullish()
    .default(null)
    .transform((value) => value?.trim() || null),
  // O rateio precisa de ao menos uma pessoa: um gasto sem rateio ficaria
  // invisível no saldo (spec 002). Duplicatas são ignoradas — é um conjunto.
  shareIds: z
    .array(z.string().min(1))
    .min(1, 'Selecione ao menos uma pessoa para dividir')
    .transform((ids) => [...new Set(ids)]),
})

/**
 * Pagamento já feito (spec 013).
 *
 * Sem trava de valor: é permitido registrar mais do que a dívida sugerida —
 * "arredonda pra R$ 150 e esquece" acontece o tempo todo, e o acerto lida com
 * o saldo invertido normalmente.
 */
export const settlementInputSchema = z
  .object({
    fromParticipantId: z.string().min(1, 'Informe quem pagou'),
    toParticipantId: z.string().min(1, 'Informe quem recebeu'),
    amountCents: amountCentsSchema,
    paidAt: isoDateSchema,
    note: z
      .string()
      .max(200)
      .nullish()
      .default(null)
      .transform((value) => value?.trim() || null),
  })
  .refine((input) => input.fromParticipantId !== input.toParticipantId, {
    message: 'Quem paga e quem recebe precisam ser pessoas diferentes',
    path: ['toParticipantId'],
  })

export const loginInputSchema = z.object({
  password: z.string().min(1, 'Informe a senha'),
})

export type ParticipantInput = z.infer<typeof participantInputSchema>
export type ExpenseInput = z.infer<typeof expenseInputSchema>
export type SettlementInput = z.infer<typeof settlementInputSchema>
