import { NextResponse } from 'next/server'
import { loginInputSchema } from '@/domain/schemas'
import {
  createSessionToken,
  isPasswordCorrect,
  SESSION_COOKIE,
  sessionCookieOptions,
} from '@/server/auth'
import { clientKey, handleError, parseBody } from '@/server/http'
import { clearAttempts, isRateLimited, registerFailedAttempt } from '@/server/rate-limit'

export async function POST(request: Request) {
  try {
    const key = clientKey(request)

    // O limite vale mesmo com a senha correta (RF-005-11, CA-09): checar antes
    // impede usar a resposta como oráculo depois do bloqueio.
    if (isRateLimited(key)) {
      return NextResponse.json(
        { error: 'Muitas tentativas. Tente novamente em alguns minutos.' },
        { status: 429 },
      )
    }

    const { password } = await parseBody(request, loginInputSchema)

    if (!isPasswordCorrect(password)) {
      registerFailedAttempt(key)
      // Mensagem genérica: não revela se o problema é senha ou configuração
      // (RF-005-06).
      return NextResponse.json({ error: 'Senha incorreta.' }, { status: 401 })
    }

    clearAttempts(key)

    const response = NextResponse.json({ ok: true })
    response.cookies.set(SESSION_COOKIE, await createSessionToken(), sessionCookieOptions())
    return response
  } catch (error) {
    return handleError(error)
  }
}
