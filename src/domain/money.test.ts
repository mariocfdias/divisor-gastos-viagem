import { describe, expect, it } from 'vitest'
import { formatCents, formatCentsForInput, parseAmount, splitCents } from './money'

describe('parseAmount (RF-002-08)', () => {
  it('RF-002-08: aceita o formato brasileiro com milhar e decimal', () => {
    expect(parseAmount('1.234,56')).toBe(123456)
  })

  it('RF-002-08: aceita vírgula sem separador de milhar', () => {
    expect(parseAmount('1234,56')).toBe(123456)
  })

  it('RF-002-08: aceita ponto como decimal', () => {
    expect(parseAmount('1234.56')).toBe(123456)
  })

  it('RF-002-08: aceita inteiro sem casas decimais', () => {
    expect(parseAmount('1234')).toBe(123400)
  })

  it('RF-002-08: aceita o símbolo da moeda e espaços', () => {
    expect(parseAmount('R$ 1.234,56')).toBe(123456)
  })

  it('trata ponto com 3 dígitos à direita como separador de milhar', () => {
    expect(parseAmount('1.234')).toBe(123400)
    expect(parseAmount('1.234.567')).toBe(123456700)
  })

  it('completa uma única casa decimal', () => {
    expect(parseAmount('12,5')).toBe(1250)
  })

  it('trunca além de duas casas decimais', () => {
    expect(parseAmount('12,999')).toBe(1299)
  })

  it('não perde centavo em valores que quebram em ponto flutuante', () => {
    // 1.1 * 100 === 110.00000000000001 em float
    expect(parseAmount('1,10')).toBe(110)
    expect(parseAmount('0,29')).toBe(29)
    expect(parseAmount('8,20')).toBe(820)
  })

  it('aceita zero e valores só com decimal', () => {
    expect(parseAmount('0')).toBe(0)
    expect(parseAmount('0,50')).toBe(50)
  })

  it('devolve null para entradas inválidas', () => {
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('abc')).toBeNull()
    expect(parseAmount('12,34,56')).toBeNull()
    expect(parseAmount('R$')).toBeNull()
  })
})

describe('formatCents (RF-003-10)', () => {
  it('RF-003-10: formata no padrão brasileiro', () => {
    //   é o espaço não-separável usado pelo Intl entre "R$" e o número.
    expect(formatCents(123456).replace(/ /g, ' ')).toBe('R$ 1.234,56')
    expect(formatCents(0).replace(/ /g, ' ')).toBe('R$ 0,00')
  })

  it('formata valores negativos', () => {
    expect(formatCents(-1234).replace(/ /g, ' ')).toBe('-R$ 12,34')
  })

  it('faz o round-trip com parseAmount', () => {
    for (const cents of [0, 1, 99, 100, 12345, 999999]) {
      expect(parseAmount(formatCentsForInput(cents))).toBe(cents)
    }
  })
})

describe('splitCents (RF-003-05, RF-003-06, RF-003-07)', () => {
  it('RF-003-05: divide exatamente quando não há resto', () => {
    expect(splitCents(9000, 3)).toEqual([3000, 3000, 3000])
  })

  it('RF-003-06: distribui 1 centavo de resto para o primeiro', () => {
    expect(splitCents(1000, 3)).toEqual([334, 333, 333])
  })

  it('RF-003-06: distribui 2 centavos de resto para os dois primeiros', () => {
    expect(splitCents(1001, 3)).toEqual([334, 334, 333])
  })

  it('RF-003-07: a soma das cotas é sempre igual ao total', () => {
    for (let total = 0; total <= 500; total++) {
      for (let n = 1; n <= 12; n++) {
        const parts = splitCents(total, n)
        expect(parts).toHaveLength(n)
        expect(parts.reduce((a, b) => a + b, 0)).toBe(total)
      }
    }
  })

  it('as cotas nunca diferem em mais de um centavo entre si', () => {
    for (let total = 0; total <= 300; total++) {
      for (let n = 1; n <= 9; n++) {
        const parts = splitCents(total, n)
        expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(1)
      }
    }
  })

  it('lida com valor menor que o número de pessoas', () => {
    expect(splitCents(2, 5)).toEqual([1, 1, 0, 0, 0])
  })

  it('devolve lista vazia para zero participantes', () => {
    expect(splitCents(1000, 0)).toEqual([])
  })

  it('rejeita valores não-inteiros ou negativos', () => {
    expect(() => splitCents(10.5, 2)).toThrow()
    expect(() => splitCents(-100, 2)).toThrow()
  })
})
