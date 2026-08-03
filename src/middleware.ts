/**
 * Guarda de acesso (spec 005).
 *
 * Tudo é protegido por padrão; só o que está listado aqui fica de fora. Uma
 * rota nova nasce protegida — o oposto (liberar por padrão e lembrar de
 * proteger) é como se esquece uma tela aberta.
 */

import { NextResponse, type NextRequest } from 'next/server'
import { isSessionValid, SESSION_COOKIE } from '@/server/auth'

const PUBLIC_PATHS = ['/login', '/api/auth/login']

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  if (PUBLIC_PATHS.includes(pathname)) return NextResponse.next()

  if (await isSessionValid(request.cookies.get(SESSION_COOKIE)?.value)) {
    return NextResponse.next()
  }

  // API responde 401 em JSON; página redireciona (RF-005-02, RF-005-03).
  if (pathname.startsWith('/api/')) {
    return NextResponse.json(
      { error: 'Sessão expirada ou inexistente.' },
      { status: 401 },
    )
  }

  const loginUrl = new URL('/login', request.url)
  // Preserva o destino original para voltar depois do login (RF-005-04).
  if (pathname !== '/') loginUrl.searchParams.set('next', `${pathname}${search}`)
  return NextResponse.redirect(loginUrl)
}

export const config = {
  // Exclui apenas assets: _next, favicon, ícones e imagens estáticas.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icons/|manifest.json).*)'],
}
