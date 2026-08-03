/**
 * Limite de tentativas de login (RF-005-11).
 *
 * LIMITAÇÃO ASSUMIDA (spec 005): o contador vive na memória da instância. Em
 * serverless, várias instâncias significam vários contadores independentes, e
 * uma instância nova zera o estado. Isso atrasa força bruta vinda de um IP só,
 * mas não detém um ataque distribuído. Bloqueio real exigiria armazenamento
 * compartilhado — dívida consciente, registrada na spec.
 */

const MAX_ATTEMPTS = 10
const WINDOW_MS = 15 * 60 * 1000

const attempts = new Map<string, number[]>()

function recent(key: string, now: number): number[] {
  const timestamps = (attempts.get(key) ?? []).filter((t) => now - t < WINDOW_MS)
  if (timestamps.length > 0) attempts.set(key, timestamps)
  else attempts.delete(key)
  return timestamps
}

/** True quando o IP já estourou o limite da janela. */
export function isRateLimited(key: string, now = Date.now()): boolean {
  return recent(key, now).length >= MAX_ATTEMPTS
}

/** Registra uma tentativa malsucedida. Login correto não consome cota. */
export function registerFailedAttempt(key: string, now = Date.now()): void {
  const timestamps = recent(key, now)
  timestamps.push(now)
  attempts.set(key, timestamps)

  // Sem isso, um ataque com IPs variados faria o mapa crescer sem limite.
  if (attempts.size > 5_000) {
    for (const [existing, times] of attempts) {
      if (times.every((t) => now - t >= WINDOW_MS)) attempts.delete(existing)
    }
  }
}

export function clearAttempts(key: string): void {
  attempts.delete(key)
}
