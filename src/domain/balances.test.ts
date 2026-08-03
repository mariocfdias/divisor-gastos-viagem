import { describe, expect, it } from 'vitest'
import {
  computeAveragePerParticipant,
  computeBalances,
  computeShares,
  computeTotal,
} from './balances'
import type { Expense, Participant } from './types'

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

const ana = participant('p1', 'Ana')
const bruno = participant('p2', 'Bruno')
const carlos = participant('p3', 'Carlos')
const todos = [ana, bruno, carlos]

const sumBalances = (participants: Participant[], expenses: Expense[]) =>
  computeBalances(participants, expenses).reduce((s, b) => s + b.balanceCents, 0)

describe('computeShares (RF-003-05, RF-003-06)', () => {
  it('RF-003-05: divide igualmente entre os participantes do rateio', () => {
    const shares = computeShares(expense('e1', 9000, 'p1', ['p1', 'p2', 'p3']))
    expect([...shares.values()]).toEqual([3000, 3000, 3000])
  })

  it('RF-003-06: distribui o resto pelos ids em ordem', () => {
    const shares = computeShares(expense('e1', 1000, 'p1', ['p3', 'p1', 'p2']))
    expect(shares.get('p1')).toBe(334)
    expect(shares.get('p2')).toBe(333)
    expect(shares.get('p3')).toBe(333)
  })

  it('RF-003-06: é determinístico independentemente da ordem de entrada', () => {
    const a = computeShares(expense('e1', 1000, 'p1', ['p1', 'p2', 'p3']))
    const b = computeShares(expense('e1', 1000, 'p1', ['p3', 'p2', 'p1']))
    expect([...a.entries()].sort()).toEqual([...b.entries()].sort())
  })

  it('ignora ids duplicados no rateio', () => {
    const shares = computeShares(expense('e1', 1000, 'p1', ['p1', 'p1', 'p2']))
    expect(shares.size).toBe(2)
    expect([...shares.values()].reduce((a, b) => a + b, 0)).toBe(1000)
  })
})

describe('computeBalances (RF-003-03, RF-003-08, RF-003-09)', () => {
  it('RF-003-03: pagador dentro do rateio (CA-05)', () => {
    const balances = computeBalances(todos, [expense('e1', 9000, 'p1', ['p1', 'p2', 'p3'])])
    expect(balances.find((b) => b.participantId === 'p1')?.balanceCents).toBe(6000)
    expect(balances.find((b) => b.participantId === 'p2')?.balanceCents).toBe(-3000)
    expect(balances.find((b) => b.participantId === 'p3')?.balanceCents).toBe(-3000)
  })

  it('RF-003-03: pagador fora do rateio (CA-06)', () => {
    const balances = computeBalances(todos, [expense('e1', 9000, 'p1', ['p2', 'p3'])])
    expect(balances.find((b) => b.participantId === 'p1')?.balanceCents).toBe(9000)
    expect(balances.find((b) => b.participantId === 'p2')?.balanceCents).toBe(-4500)
    expect(balances.find((b) => b.participantId === 'p3')?.balanceCents).toBe(-4500)
  })

  it('RF-003-03: registra pago e devido separadamente', () => {
    const balances = computeBalances(todos, [expense('e1', 9000, 'p1', ['p1', 'p2', 'p3'])])
    const anaBalance = balances.find((b) => b.participantId === 'p1')!
    expect(anaBalance.paidCents).toBe(9000)
    expect(anaBalance.owedCents).toBe(3000)
  })

  it('RF-003-09: participante sem gastos aparece com saldo zero', () => {
    const diego = participant('p4', 'Diego')
    const balances = computeBalances(
      [...todos, diego],
      [expense('e1', 9000, 'p1', ['p1', 'p2', 'p3'])],
    )
    expect(balances.find((b) => b.participantId === 'p4')?.balanceCents).toBe(0)
    expect(balances).toHaveLength(4)
  })

  it('RF-003-08: a soma dos saldos é zero com divisão exata', () => {
    expect(sumBalances(todos, [expense('e1', 9000, 'p1', ['p1', 'p2', 'p3'])])).toBe(0)
  })

  it('RF-003-08: a soma dos saldos é zero com resto na divisão', () => {
    expect(sumBalances(todos, [expense('e1', 1000, 'p1', ['p1', 'p2', 'p3'])])).toBe(0)
  })

  it('RF-003-08: a soma dos saldos é zero em cenários variados', () => {
    // Valores escolhidos para produzir restos diferentes em cada gasto.
    for (let amount = 1; amount <= 200; amount++) {
      const expenses = [
        expense('e1', amount, 'p1', ['p1', 'p2', 'p3']),
        expense('e2', amount * 7, 'p2', ['p2', 'p3']),
        expense('e3', amount * 13, 'p3', ['p1', 'p3']),
        expense('e4', amount * 3, 'p1', ['p2']),
      ]
      expect(sumBalances(todos, expenses)).toBe(0)
    }
  })

  it('viagem sem gastos gera saldos zerados (CA-08)', () => {
    const balances = computeBalances(todos, [])
    expect(balances.every((b) => b.balanceCents === 0)).toBe(true)
  })
})

describe('computeTotal e computeAveragePerParticipant (RF-003-01, RF-003-02)', () => {
  it('RF-003-01: soma o total dos gastos', () => {
    expect(
      computeTotal([
        expense('e1', 9000, 'p1', ['p1']),
        expense('e2', 1050, 'p2', ['p2']),
      ]),
    ).toBe(10050)
  })

  it('RF-003-02: calcula a média por participante', () => {
    expect(
      computeAveragePerParticipant([expense('e1', 9000, 'p1', ['p1', 'p2', 'p3'])], 3),
    ).toBe(3000)
  })

  it('RF-003-02: não divide por zero sem participantes (CA-08)', () => {
    expect(computeAveragePerParticipant([expense('e1', 9000, 'p1', ['p1'])], 0)).toBe(0)
  })
})
