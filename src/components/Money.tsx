import { formatCents } from '@/domain/money'

/**
 * Valor monetário (RF-003-10).
 *
 * `signed` colore e rotula saldos: verde para quem tem a receber, vermelho
 * para quem tem a pagar (RF-003-04). A cor nunca é a única pista — o sinal
 * continua visível, para não depender de percepção de cor.
 */
export function Money({
  cents,
  signed = false,
  className = '',
}: {
  cents: number
  signed?: boolean
  className?: string
}) {
  if (!signed) return <span className={className}>{formatCents(cents)}</span>

  const tone =
    cents > 0 ? 'text-emerald-600' : cents < 0 ? 'text-rose-600' : 'text-slate-500'
  const prefix = cents > 0 ? '+' : ''

  return (
    <span className={`${tone} ${className}`}>
      {prefix}
      {formatCents(cents)}
    </span>
  )
}
