/**
 * Dinheiro em centavos inteiros (ADR-001).
 *
 * Toda a aritmética do app acontece em inteiros. A conversão de/para texto
 * acontece apenas nas bordas: `parseAmount` na entrada, `formatCents` na saída.
 */

/** R$ 10.000.000,00 — barreira contra erro de digitação (spec 002). */
export const MAX_AMOUNT_CENTS = 1_000_000_000

const BRL = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

/** Formata centavos no padrão brasileiro: 123456 → "R$ 1.234,56" (RF-003-10). */
export function formatCents(cents: number): string {
  return BRL.format(cents / 100)
}

/** Formata para dentro de um input de texto: 123456 → "1234,56". */
export function formatCentsForInput(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(cents)
  return `${sign}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, '0')}`
}

/**
 * Interpreta um valor digitado e devolve centavos, ou `null` se não for um
 * número válido (RF-002-08).
 *
 * Aceita "1.234,56", "1234,56", "1234.56", "1234" e "R$ 1.234,56".
 *
 * Ambiguidade do ponto: em "1.234" o ponto é separador de milhar (pt-BR), mas
 * em "1234.56" é decimal. A regra é: um único ponto seguido de 1 ou 2 dígitos
 * até o fim é decimal; qualquer outro ponto é milhar. A vírgula, quando
 * presente, é sempre o separador decimal.
 */
export function parseAmount(input: string): number | null {
  const cleaned = input.replace(/[R$\s ]/g, '')
  if (cleaned === '') return null

  const negative = cleaned.startsWith('-')
  const unsigned = negative ? cleaned.slice(1) : cleaned
  if (!/^[\d.,]+$/.test(unsigned)) return null

  let normalized: string
  if (unsigned.includes(',')) {
    // Vírgula presente: ela é o decimal, pontos são milhar.
    if ((unsigned.match(/,/g) ?? []).length > 1) return null
    normalized = unsigned.replace(/\./g, '').replace(',', '.')
  } else if (/^\d+\.\d{1,2}$/.test(unsigned)) {
    // Único ponto com 1-2 casas: decimal.
    normalized = unsigned
  } else {
    // Demais casos com ponto: separador de milhar.
    normalized = unsigned.replace(/\./g, '')
  }

  const [intPart, fracPart = ''] = normalized.split('.')
  if (intPart === '' && fracPart === '') return null
  if (!/^\d*$/.test(intPart) || !/^\d*$/.test(fracPart)) return null

  const cents =
    Number(intPart || '0') * 100 + Number(fracPart.padEnd(2, '0').slice(0, 2) || '0')

  if (!Number.isFinite(cents)) return null
  return negative ? -cents : cents
}

/**
 * Divide `totalCents` entre `n` participantes distribuindo o resto em centavos
 * (RF-003-05, RF-003-06).
 *
 * Os primeiros `resto` participantes recebem um centavo a mais. Cabe a quem
 * chama garantir que a lista de participantes esteja ordenada por id, que é o
 * que torna a distribuição determinística (ver `computeBalances`).
 *
 * Invariante: `sum(splitCents(t, n)) === t` para qualquer t ≥ 0 e n > 0.
 */
export function splitCents(totalCents: number, n: number): number[] {
  if (!Number.isInteger(totalCents)) {
    throw new Error(`splitCents espera centavos inteiros, recebeu ${totalCents}`)
  }
  if (totalCents < 0) {
    throw new Error(`splitCents espera um valor não-negativo, recebeu ${totalCents}`)
  }
  if (n <= 0) return []

  const base = Math.floor(totalCents / n)
  const remainder = totalCents - base * n
  return Array.from({ length: n }, (_, i) => (i < remainder ? base + 1 : base))
}
