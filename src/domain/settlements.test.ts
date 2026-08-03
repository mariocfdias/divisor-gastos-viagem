/**
 * Registrar acertos já pagos (spec 013).
 *
 * O risco desta feature é silencioso: um pagamento mal contabilizado não gera
 * erro, só faz o saldo de alguém ficar errado. Por isso o foco dos testes é a
 * invariante — a soma dos saldos precisa continuar sendo exatamente zero em
 * todo cenário, inclusive nos torpes (pagar demais, pagar na direção errada).
 */

import { describe, expect, it } from 'vitest'
import { computeSettlement } from './settlement'
import { computeTripSummary } from './summary'
import { computeBalances } from './balances'
import type { Expense, Participant, Settlement } from './types'

function participant(id: string, name: string): Participant {
  return { id, tripId: 't1', name, createdAt: '2026-01-01T00:00:00.000Z' }
}

function expense(
  id: string,
  amountCents: number,
  payerId: string,
  shareIds: string[],
): Expense {
  return {
    id,
    tripId: 't1',
    description: `Gasto ${id}`,
    amountCents,
    payerId,
    paymentMethod: 'pix',
    occurredAt: '2026-01-01T12:00:00.000Z',
    notes: null,
    shareIds,
    createdAt: '2026-01-01T12:00:00.000Z',
    updatedAt: '2026-01-01T12:00:00.000Z',
  }
}

function settlement(
  id: string,
  fromParticipantId: string,
  toParticipantId: string,
  amountCents: number,
): Settlement {
  return {
    id,
    tripId: 't1',
    fromParticipantId,
    toParticipantId,
    amountCents,
    paidAt: '2026-01-02T10:00:00.000Z',
    note: null,
    createdAt: '2026-01-02T10:00:00.000Z',
  }
}

const ana = participant('p1', 'Ana')
const bruno = participant('p2', 'Bruno')
const carlos = participant('p3', 'Carlos')
const todos = [ana, bruno, carlos]

/** Ana pagou R$ 360,00 dividido entre os três: +240 / -120 / -120. */
const gastoBase = [expense('e1', 36000, 'p1', ['p1', 'p2', 'p3'])]

const saldo = (balances: ReturnType<typeof computeBalances>, id: string) =>
  balances.find((b) => b.participantId === id)!.balanceCents

const somaSaldos = (balances: ReturnType<typeof computeBalances>) =>
  balances.reduce((total, b) => total + b.balanceCents, 0)

describe('saldos com pagamentos (RF-013-03)', () => {
  it('RF-013-03: quem paga sobe o saldo e quem recebe desce (CA-01)', () => {
    const antes = computeBalances(todos, gastoBase)
    expect(saldo(antes, 'p2')).toBe(-12000)
    expect(saldo(antes, 'p1')).toBe(24000)

    const depois = computeBalances(todos, gastoBase, [
      settlement('s1', 'p2', 'p1', 12000),
    ])
    expect(saldo(depois, 'p2')).toBe(0)
    expect(saldo(depois, 'p1')).toBe(12000)
  })

  it('RF-013-03: registra separadamente o que foi pago e recebido no acerto', () => {
    const balances = computeBalances(todos, gastoBase, [
      settlement('s1', 'p2', 'p1', 12000),
    ])
    const brunoBalance = balances.find((b) => b.participantId === 'p2')!
    const anaBalance = balances.find((b) => b.participantId === 'p1')!

    expect(brunoBalance.settlementsPaidCents).toBe(12000)
    expect(brunoBalance.settlementsReceivedCents).toBe(0)
    expect(anaBalance.settlementsReceivedCents).toBe(12000)
    // O histórico do gasto não é alterado por um pagamento.
    expect(anaBalance.paidCents).toBe(36000)
  })

  it('RF-003-08: a soma dos saldos continua zero com pagamentos (CA-07)', () => {
    expect(
      somaSaldos(
        computeBalances(todos, gastoBase, [
          settlement('s1', 'p2', 'p1', 12000),
          settlement('s2', 'p3', 'p1', 5000),
        ]),
      ),
    ).toBe(0)
  })

  it('RF-003-08: soma zero mesmo com pagamento maior que a dívida', () => {
    const balances = computeBalances(todos, gastoBase, [
      settlement('s1', 'p2', 'p1', 20000),
    ])
    // Bruno devia 120, pagou 200: agora tem 80 a receber.
    expect(saldo(balances, 'p2')).toBe(8000)
    expect(somaSaldos(balances)).toBe(0)
  })

  it('RF-003-08: soma zero mesmo com pagamento na direção errada', () => {
    expect(
      somaSaldos(computeBalances(todos, gastoBase, [settlement('s1', 'p1', 'p2', 3000)])),
    ).toBe(0)
  })

  it('RF-003-08: soma zero com pagamentos sobre divisão com resto', () => {
    // R$ 10,00 entre 3 não divide exato.
    const gastos = [expense('e1', 1000, 'p1', ['p1', 'p2', 'p3'])]
    for (let valor = 1; valor <= 400; valor++) {
      expect(
        somaSaldos(computeBalances(todos, gastos, [settlement('s1', 'p2', 'p1', valor)])),
      ).toBe(0)
    }
  })

  it('pagamento entre pessoas sem gasto nenhum move só os dois saldos', () => {
    const balances = computeBalances(todos, [], [settlement('s1', 'p2', 'p3', 5000)])
    expect(saldo(balances, 'p1')).toBe(0)
    expect(saldo(balances, 'p2')).toBe(5000)
    expect(saldo(balances, 'p3')).toBe(-5000)
    expect(somaSaldos(balances)).toBe(0)
  })
})

describe('acerto após pagamentos (RF-013-04, RF-013-09)', () => {
  it('RF-013-04: a transferência quitada some das sugestões (CA-02)', () => {
    const antes = computeSettlement(computeBalances(todos, gastoBase))
    expect(antes).toHaveLength(2)

    const depois = computeSettlement(
      computeBalances(todos, gastoBase, [settlement('s1', 'p2', 'p1', 12000)]),
    )
    expect(depois).toHaveLength(1)
    expect(depois[0].fromId).toBe('p3')
  })

  it('RF-013-09: quitar tudo zera as sugestões (CA-05)', () => {
    const transfers = computeSettlement(
      computeBalances(todos, gastoBase, [
        settlement('s1', 'p2', 'p1', 12000),
        settlement('s2', 'p3', 'p1', 12000),
      ]),
    )
    expect(transfers).toEqual([])
  })

  it('RF-013-07: remover o pagamento devolve os saldos ao estado anterior (CA-04)', () => {
    const original = computeBalances(todos, gastoBase)
    const comPagamento = computeBalances(todos, gastoBase, [
      settlement('s1', 'p2', 'p1', 12000),
    ])
    const semPagamento = computeBalances(todos, gastoBase, [])

    expect(comPagamento).not.toEqual(original)
    expect(semPagamento).toEqual(original)
  })

  it('CA-06: um gasto novo depois de tudo quitado reabre o acerto', () => {
    const pagamentos = [
      settlement('s1', 'p2', 'p1', 12000),
      settlement('s2', 'p3', 'p1', 12000),
    ]
    expect(computeSettlement(computeBalances(todos, gastoBase, pagamentos))).toEqual([])

    const comGastoNovo = [...gastoBase, expense('e2', 3000, 'p1', ['p1', 'p2', 'p3'])]
    const transfers = computeSettlement(computeBalances(todos, comGastoNovo, pagamentos))
    expect(transfers.length).toBeGreaterThan(0)
    // Os pagamentos anteriores continuam valendo: ninguém paga de novo os 120.
    expect(transfers.every((t) => t.amountCents <= 1000)).toBe(true)
  })

  it('o pagamento a mais inverte a direção da dívida', () => {
    const transfers = computeSettlement(
      computeBalances(todos, gastoBase, [
        settlement('s1', 'p2', 'p1', 20000),
        settlement('s2', 'p3', 'p1', 12000),
      ]),
    )
    // Ana precisa devolver os R$ 80,00 que recebeu a mais.
    expect(transfers).toHaveLength(1)
    expect(transfers[0].fromId).toBe('p1')
    expect(transfers[0].toId).toBe('p2')
    expect(transfers[0].amountCents).toBe(8000)
  })
})

describe('progresso do acerto (RF-013-08)', () => {
  it('RF-013-08: sem pagamentos, nada quitado e tudo restante', () => {
    const summary = computeTripSummary(todos, gastoBase, [])
    expect(summary.settledCents).toBe(0)
    expect(summary.remainingCents).toBe(24000)
  })

  it('RF-013-08: um pagamento move o quitado e reduz o restante', () => {
    const summary = computeTripSummary(todos, gastoBase, [
      settlement('s1', 'p2', 'p1', 12000),
    ])
    expect(summary.settledCents).toBe(12000)
    expect(summary.remainingCents).toBe(12000)
  })

  it('RF-013-08: com tudo quitado, o restante é zero', () => {
    const summary = computeTripSummary(todos, gastoBase, [
      settlement('s1', 'p2', 'p1', 12000),
      settlement('s2', 'p3', 'p1', 12000),
    ])
    expect(summary.settledCents).toBe(24000)
    expect(summary.remainingCents).toBe(0)
  })

  it('viagem sem gastos e sem pagamentos não quebra', () => {
    const summary = computeTripSummary(todos, [], [])
    expect(summary.settledCents).toBe(0)
    expect(summary.remainingCents).toBe(0)
    expect(summary.transfers).toEqual([])
  })
})

describe('cenários gerados (RF-003-08)', () => {
  it('a soma dos saldos é zero com gastos e pagamentos variados', () => {
    for (let seed = 1; seed <= 120; seed++) {
      const gastos = Array.from({ length: 3 }, (_, i) =>
        expense(
          `e${i}`,
          seed * (i + 2) + i,
          `p${((seed + i) % 3) + 1}`,
          todos.slice(0, ((seed + i) % 3) + 1).map((p) => p.id),
        ),
      )
      const pagamentos = Array.from({ length: 2 }, (_, i) => {
        const from = ((seed + i) % 3) + 1
        const to = ((seed + i + 1) % 3) + 1
        return settlement(`s${i}`, `p${from}`, `p${to}`, seed * (i + 1) + 1)
      })

      const balances = computeBalances(todos, gastos, pagamentos)
      expect(somaSaldos(balances)).toBe(0)

      // E o acerto continua fechando exatamente.
      const final = new Map(balances.map((b) => [b.participantId, b.balanceCents]))
      for (const t of computeSettlement(balances)) {
        final.set(t.fromId, final.get(t.fromId)! + t.amountCents)
        final.set(t.toId, final.get(t.toId)! - t.amountCents)
      }
      for (const v of final.values()) expect(v).toBe(0)
    }
  })
})
