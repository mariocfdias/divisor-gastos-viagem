/**
 * Acesso por senha compartilhada (spec 005).
 *
 * O que esta proteção faz e o que não faz está documentado na spec — em
 * resumo: protege contra quem topa com a URL, não contra quem tem a senha nem
 * contra atacante determinado.
 *
 * Usa `jose` (Web Crypto) em vez de `node:crypto` porque o middleware roda no
 * runtime Edge, onde `node:crypto` não existe.
 */

import { jwtVerify, SignJWT } from 'jose'

export const SESSION_COOKIE = 'dgv_session'
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 30 // 30 dias (RF-005-07)

export class ConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConfigError'
  }
}

/**
 * Falha fechada (RF-005-14): sem configuração, o login quebra em vez de
 * liberar o acesso. "Sem senha definida, entra todo mundo" é como apps vazam.
 */
function readSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET
  if (!secret || secret.length < 16) {
    throw new ConfigError(
      'SESSION_SECRET não está configurado (mínimo de 16 caracteres).',
    )
  }
  return new TextEncoder().encode(secret)
}

function readPassword(): string {
  const password = process.env.APP_PASSWORD
  if (!password) {
    throw new ConfigError('APP_PASSWORD não está configurado.')
  }
  return password
}

/**
 * Comparação em tempo constante (RF-005-10).
 *
 * Percorre sempre o comprimento inteiro e acumula as diferenças. Com `===`, o
 * tempo de resposta vazaria o tamanho do prefixo correto da senha.
 */
export function safeEqual(a: string, b: string): boolean {
  const bytesA = new TextEncoder().encode(a)
  const bytesB = new TextEncoder().encode(b)
  const length = Math.max(bytesA.length, bytesB.length)

  let diff = bytesA.length ^ bytesB.length
  for (let i = 0; i < length; i++) {
    diff |= (bytesA[i] ?? 0) ^ (bytesB[i] ?? 0)
  }
  return diff === 0
}

/** Verifica a senha do grupo. Lança ConfigError se o app não estiver configurado. */
export function isPasswordCorrect(candidate: string): boolean {
  return safeEqual(candidate, readPassword())
}

/** Cria o token de sessão. Sem identidade no payload: não há quem identificar. */
export async function createSessionToken(): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(readSecret())
}

/**
 * Valida o token. Assinatura inválida, expirado ou ausente são todos tratados
 * como "sem sessão" (RF-005-08) — o motivo não interessa a quem chama.
 */
export async function isSessionValid(token: string | undefined): Promise<boolean> {
  if (!token) return false
  try {
    await jwtVerify(token, readSecret(), { algorithms: ['HS256'] })
    return true
  } catch {
    return false
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DURATION_SECONDS,
  }
}
