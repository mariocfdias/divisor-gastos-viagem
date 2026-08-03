/** Utilidades compartilhadas pelos Route Handlers. */

import { NextResponse } from 'next/server'
import { ZodError, type output, type ZodTypeAny } from 'zod'
import { AppError } from './errors'
import { ConfigError } from './auth'

/**
 * Traduz exceções em resposta HTTP.
 *
 * Erros conhecidos viram status e mensagem exibíveis; erros inesperados viram
 * 500 com mensagem genérica e log no servidor — nunca vazam detalhe interno
 * para o cliente.
 */
export function handleError(error: unknown): NextResponse {
  if (error instanceof ZodError) {
    const first = error.issues[0]
    return NextResponse.json(
      { error: first?.message ?? 'Dados inválidos.', issues: error.issues },
      { status: 400 },
    )
  }

  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message }, { status: error.status })
  }

  if (error instanceof ConfigError) {
    console.error('[config]', error.message)
    return NextResponse.json(
      { error: 'O aplicativo não está configurado corretamente.' },
      { status: 500 },
    )
  }

  console.error('[erro inesperado]', error)
  return NextResponse.json(
    { error: 'Não foi possível concluir a operação. Tente novamente.' },
    { status: 500 },
  )
}

/**
 * Lê e valida o corpo JSON da requisição.
 *
 * Genérico sobre o schema (e não sobre o tipo) para que o retorno seja o tipo
 * de *saída* do Zod — o que sai depois dos `transform`, não o que entra.
 */
export async function parseBody<S extends ZodTypeAny>(
  request: Request,
  schema: S,
): Promise<output<S>> {
  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    throw new AppError(400, 'Corpo da requisição inválido.')
  }
  return schema.parse(raw)
}

/** Identifica o cliente para o rate limit. Sem cabeçalho de proxy, cai em 'desconhecido'. */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  return request.headers.get('x-real-ip')?.trim() || 'desconhecido'
}
