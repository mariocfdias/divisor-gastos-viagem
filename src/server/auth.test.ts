import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  createSessionToken,
  isPasswordCorrect,
  isSessionValid,
  safeEqual,
} from './auth'
import { clearAttempts, isRateLimited, registerFailedAttempt } from './rate-limit'

const ORIGINAL_ENV = { ...process.env }

beforeEach(() => {
  process.env.APP_PASSWORD = 'viagem2026'
  process.env.SESSION_SECRET = 'segredo-de-teste-com-mais-de-16-chars'
})

afterEach(() => {
  process.env = { ...ORIGINAL_ENV }
})

describe('safeEqual (RF-005-10)', () => {
  it('reconhece strings iguais', () => {
    expect(safeEqual('viagem2026', 'viagem2026')).toBe(true)
  })

  it('rejeita strings diferentes, inclusive de tamanhos diferentes', () => {
    expect(safeEqual('viagem2026', 'viagem2027')).toBe(false)
    expect(safeEqual('viagem2026', 'viagem')).toBe(false)
    expect(safeEqual('', 'viagem2026')).toBe(false)
  })

  it('lida com acentos e emoji sem quebrar', () => {
    expect(safeEqual('praiã✈️', 'praiã✈️')).toBe(true)
    expect(safeEqual('praiã✈️', 'praia✈️')).toBe(false)
  })
})

describe('isPasswordCorrect (RF-005-05, RF-005-06, RF-005-14)', () => {
  it('RF-005-05: aceita a senha configurada', () => {
    expect(isPasswordCorrect('viagem2026')).toBe(true)
  })

  it('RF-005-06: rejeita senha errada', () => {
    expect(isPasswordCorrect('errada')).toBe(false)
  })

  it('RF-005-14: falha fechado quando APP_PASSWORD não está definido (CA-10)', () => {
    delete process.env.APP_PASSWORD
    expect(() => isPasswordCorrect('qualquer')).toThrow(/APP_PASSWORD/)
  })
})

describe('sessão (RF-005-07, RF-005-08, RF-005-12)', () => {
  it('RF-005-07: um token recém-criado é válido (CA-03)', async () => {
    expect(await isSessionValid(await createSessionToken())).toBe(true)
  })

  it('RF-005-08: token ausente é inválido', async () => {
    expect(await isSessionValid(undefined)).toBe(false)
    expect(await isSessionValid('')).toBe(false)
  })

  it('RF-005-08: token adulterado é inválido (CA-06)', async () => {
    const token = await createSessionToken()
    const [header, payload, signature] = token.split('.')
    expect(await isSessionValid(`${header}.${payload}.${signature.slice(0, -2)}xx`)).toBe(
      false,
    )
    expect(await isSessionValid('nao.e.um.jwt')).toBe(false)
  })

  it('RF-005-12: trocar o segredo invalida as sessões (CA-08)', async () => {
    const token = await createSessionToken()
    process.env.SESSION_SECRET = 'outro-segredo-completamente-diferente'
    expect(await isSessionValid(token)).toBe(false)
  })

  it('RF-005-14: sem SESSION_SECRET, nenhuma sessão é aceita', async () => {
    const token = await createSessionToken()
    delete process.env.SESSION_SECRET
    expect(await isSessionValid(token)).toBe(false)
  })
})

describe('rate limit (RF-005-11)', () => {
  const ip = '203.0.113.10'
  afterEach(() => clearAttempts(ip))

  it('RF-005-11: libera abaixo do limite', () => {
    for (let i = 0; i < 9; i++) registerFailedAttempt(ip)
    expect(isRateLimited(ip)).toBe(false)
  })

  it('RF-005-11: bloqueia a partir de 10 tentativas (CA-09)', () => {
    for (let i = 0; i < 10; i++) registerFailedAttempt(ip)
    expect(isRateLimited(ip)).toBe(true)
  })

  it('RF-005-11: tentativas antigas saem da janela de 15 minutos', () => {
    const start = Date.now()
    for (let i = 0; i < 10; i++) registerFailedAttempt(ip, start)
    expect(isRateLimited(ip, start)).toBe(true)
    expect(isRateLimited(ip, start + 16 * 60 * 1000)).toBe(false)
  })

  it('o bloqueio é por IP, não global', () => {
    for (let i = 0; i < 10; i++) registerFailedAttempt(ip)
    expect(isRateLimited('198.51.100.7')).toBe(false)
  })
})
