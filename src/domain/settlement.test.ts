import { describe, expect, it } from 'vitest'
import { computeBalances } from './balances'
import { computeSettlement, totalToTransfer } from './settlement'
import type { Balance, Expense, Participant, Transfer } from './types'

function balance(id: string, name: string, balanceCents: number): Balance {
  return {
    participantId: id,
    name,
    paidCents: Math.max(balanceCents, 0),
    owedCents: Math.max(-balanceCents, 0),
    settlementsPaidCents: 0,
    settlementsReceivedCents: 0,
    balanceCents,
  }
}

/** Aplica as transferências e devolve os saldos resultantes (RF-004-04). */
function applyTransfers(balances: Balance[], transfers: Transfer[]): Map<string, number> {
  const result = new Map(balances.map((b) => [b.participantId, b.balanceCents]))
  for (const transfer of transfers) {
    result.set(transfer.fromId, (result.get(transfer.fromId) ?? 0) + transfer.amountCents)
    result.set(transfer.toId, (result.get(transfer.toId) ?? 0) - transfer.amountCents)
  }
  return result
}

describe('computeSettlement (spec 004)', () => {
  it('RF-004-01: caso simples com um credor e dois devedores (CA-01)', () => {
    const transfers = computeSettlement([
      balance('p1', 'Ana', 24000),
      balance('p2', 'Bruno', -14000),
      balance('p3', 'Carlos', -10000),
    ])

    expect(transfers).toHaveLength(2)
    expect(transfers).toContainEqual({
      fromId: 'p2',
      fromName: 'Bruno',
      toId: 'p1',
      toName: 'Ana',
      amountCents: 14000,
    })
    expect(transfers).toContainEqual({
      fromId: 'p3',
      fromName: 'Carlos',
      toId: 'p1',
      toName: 'Ana',
      amountCents: 10000,
    })
  })

  it('RF-004-06: nenhuma transferência quando todos estão zerados (CA-05)', () => {
    expect(computeSettlement([balance('p1', 'Ana', 0), balance('p2', 'Bruno', 0)])).toEqual([])
  })

  it('RF-004-06: nenhuma transferência sem participantes', () => {
    expect(computeSettlement([])).toEqual([])
  })

  it('RF-004-03: gera no máximo n-1 transferências (CA-02)', () => {
    const cases: Balance[][] = [
      [balance('p1', 'A', 100), balance('p2', 'B', -100)],
      [balance('p1', 'A', 500), balance('p2', 'B', -200), balance('p3', 'C', -300)],
      [
        balance('p1', 'A', 1000),
        balance('p2', 'B', 500),
        balance('p3', 'C', -700),
        balance('p4', 'D', -800),
      ],
      [
        balance('p1', 'A', 333),
        balance('p2', 'B', -111),
        balance('p3', 'C', -111),
        balance('p4', 'D', -111),
      ],
      [
        balance('p1', 'A', 1),
        balance('p2', 'B', 2),
        balance('p3', 'C', 3),
        balance('p4', 'D', -6),
      ],
    ]

    for (const balances of cases) {
      const naoZerados = balances.filter((b) => b.balanceCents !== 0).length
      expect(computeSettlement(balances).length).toBeLessThanOrEqual(naoZerados - 1)
    }
  })

  it('RF-004-04: aplicar as transferências zera todos os saldos (CA-03)', () => {
    const balances = [
      balance('p1', 'A', 12345),
      balance('p2', 'B', -4115),
      balance('p3', 'C', -4115),
      balance('p4', 'D', -4115),
    ]
    const resultado = applyTransfers(balances, computeSettlement(balances))
    for (const saldo of resultado.values()) {
      expect(saldo).toBe(0)
    }
  })

  it('RF-004-05 e RF-004-07: nenhuma transferência inútil (CA-04)', () => {
    const balances = [
      balance('p1', 'A', 700),
      balance('p2', 'B', 300),
      balance('p3', 'C', -450),
      balance('p4', 'D', -550),
    ]
    for (const transfer of computeSettlement(balances)) {
      expect(transfer.amountCents).toBeGreaterThan(0)
      expect(transfer.fromId).not.toBe(transfer.toId)
    }
  })

  it('RF-004-08: é determinístico com a ordem de entrada embaralhada (CA-06)', () => {
    const balances = [
      balance('p1', 'A', 700),
      balance('p2', 'B', 300),
      balance('p3', 'C', -450),
      balance('p4', 'D', -550),
    ]
    const primeiro = computeSettlement(balances)
    const segundo = computeSettlement([...balances].reverse())
    expect(segundo).toEqual(primeiro)
  })

  it('RF-004-08: desempata valores iguais pelo id', () => {
    const transfers = computeSettlement([
      balance('p2', 'Bruno', 100),
      balance('p1', 'Ana', 100),
      balance('p3', 'Carlos', -200),
    ])
    expect(transfers[0].toId).toBe('p1')
  })

  it('RF-004-09: soma o total a transferir', () => {
    const transfers = computeSettlement([
      balance('p1', 'Ana', 24000),
      balance('p2', 'Bruno', -14000),
      balance('p3', 'Carlos', -10000),
    ])
    expect(totalToTransfer(transfers)).toBe(24000)
  })

  it('CA-07: fecha exato quando a divisão tem resto', () => {
    const participants: Participant[] = ['p1', 'p2', 'p3'].map((id, i) => ({
      id,
      tripId: 't1',
      name: ['Ana', 'Bruno', 'Carlos'][i],
      createdAt: '2026-01-01T00:00:00.000Z',
    }))
    const expenses: Expense[] = [
      {
        id: 'e1',
        tripId: 't1',
        description: 'Café',
        amountCents: 1000,
        payerId: 'p1',
        paymentMethod: 'dinheiro',
        occurredAt: '2026-01-01T12:00:00.000Z',
        notes: null,
        shareIds: ['p1', 'p2', 'p3'],
        createdAt: '2026-01-01T12:00:00.000Z',
        updatedAt: '2026-01-01T12:00:00.000Z',
      },
    ]

    const balances = computeBalances(participants, expenses)
    const resultado = applyTransfers(balances, computeSettlement(balances))
    for (const saldo of resultado.values()) {
      expect(saldo).toBe(0)
    }
  })

  it('zera os saldos em cenários gerados com restos variados', () => {
    for (let seed = 1; seed <= 120; seed++) {
      const participants: Participant[] = Array.from({ length: 5 }, (_, i) => ({
        id: `p${i + 1}`,
        tripId: 't1',
        name: `P${i + 1}`,
        createdAt: '2026-01-01T00:00:00.000Z',
      }))
      const expenses: Expense[] = Array.from({ length: 4 }, (_, i) => {
        const shareCount = ((seed + i) % 4) + 2
        return {
          id: `e${i}`,
          tripId: 't1',
          description: `Gasto ${i}`,
          amountCents: seed * (i + 3) + i,
          payerId: `p${((seed + i) % 5) + 1}`,
          paymentMethod: 'pix' as const,
          occurredAt: '2026-01-01T12:00:00.000Z',
          notes: null,
          shareIds: participants.slice(0, shareCount).map((p) => p.id),
          createdAt: '2026-01-01T12:00:00.000Z',
          updatedAt: '2026-01-01T12:00:00.000Z',
        }
      })

      const balances = computeBalances(participants, expenses)
      const transfers = computeSettlement(balances)
      const naoZerados = balances.filter((b) => b.balanceCents !== 0).length

      expect(transfers.length).toBeLessThanOrEqual(Math.max(naoZerados - 1, 0))
      for (const saldo of applyTransfers(balances, transfers).values()) {
        expect(saldo).toBe(0)
      }
    }
  })
})
