/**
 * Acerto de contas: transforma saldos em transferências (spec 004).
 *
 * Algoritmo guloso: casa sempre o maior credor com o maior devedor. Cada
 * iteração zera pelo menos um participante, o que garante no máximo n-1
 * transferências (RF-004-03).
 *
 * Não garante o mínimo absoluto de transferências — esse problema é NP-difícil
 * no caso geral —, mas garante o limite n-1 e, para grupos de viagem (3 a 15
 * pessoas), encontra o ótimo na prática.
 */

import type { Balance, Transfer } from './types'

interface Node {
  id: string
  name: string
  amountCents: number
}

/**
 * Transferências que zeram todos os saldos.
 *
 * Pressupõe que a soma dos saldos é zero (RF-003-08), o que é garantido por
 * `computeBalances`. Nenhuma transferência tem valor ≤ 0 nem a mesma pessoa
 * nas duas pontas (RF-004-05, RF-004-07).
 */
export function computeSettlement(balances: Balance[]): Transfer[] {
  // Desempate por id mantém a saída determinística (RF-004-08).
  const byAmountDesc = (a: Node, b: Node) =>
    b.amountCents - a.amountCents || a.id.localeCompare(b.id)

  const creditors: Node[] = balances
    .filter((b) => b.balanceCents > 0)
    .map((b) => ({ id: b.participantId, name: b.name, amountCents: b.balanceCents }))
    .sort(byAmountDesc)

  const debtors: Node[] = balances
    .filter((b) => b.balanceCents < 0)
    .map((b) => ({ id: b.participantId, name: b.name, amountCents: -b.balanceCents }))
    .sort(byAmountDesc)

  const transfers: Transfer[] = []
  let c = 0
  let d = 0

  while (c < creditors.length && d < debtors.length) {
    const creditor = creditors[c]
    const debtor = debtors[d]
    const amountCents = Math.min(creditor.amountCents, debtor.amountCents)

    if (amountCents > 0) {
      transfers.push({
        fromId: debtor.id,
        fromName: debtor.name,
        toId: creditor.id,
        toName: creditor.name,
        amountCents,
      })
    }

    creditor.amountCents -= amountCents
    debtor.amountCents -= amountCents

    if (creditor.amountCents === 0) c++
    if (debtor.amountCents === 0) d++
  }

  return transfers
}

/** Total a ser transferido no acerto (RF-004-09). */
export function totalToTransfer(transfers: Transfer[]): number {
  return transfers.reduce((sum, transfer) => sum + transfer.amountCents, 0)
}
