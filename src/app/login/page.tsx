'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'
import { api } from '@/lib/api'
import { ErrorBanner } from '@/components/ui'

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      await api.login(password)
      // Volta ao destino original (RF-005-04). Só caminhos internos: um "next"
      // apontando para fora viraria redirecionamento aberto.
      const next = searchParams.get('next')
      const destination = next && next.startsWith('/') && !next.startsWith('//') ? next : '/'
      router.replace(destination)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar.')
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card w-full max-w-sm space-y-4">
      <div className="text-center">
        <span className="text-4xl" aria-hidden>
          🧳
        </span>
        <h1 className="mt-2 text-xl font-bold text-slate-900">Divisor de Gastos</h1>
        <p className="mt-1 text-sm text-slate-500">
          Digite a senha combinada com o grupo da viagem.
        </p>
      </div>

      <div>
        <label htmlFor="password" className="field-label">
          Senha
        </label>
        <input
          id="password"
          name="password"
          type="password"
          className="field"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          autoFocus
          required
        />
      </div>

      {error && <ErrorBanner message={error} />}

      <button type="submit" className="btn-primary w-full" disabled={submitting}>
        {submitting ? 'Entrando…' : 'Entrar'}
      </button>
    </form>
  )
}

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </main>
  )
}
