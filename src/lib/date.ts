/**
 * Datas na hora local do usuário.
 *
 * O banco guarda ISO-8601 em UTC; a tela mostra e edita no fuso do celular. As
 * conversões ficam todas aqui — `<input type="datetime-local">` trabalha com
 * hora local sem fuso, e misturar isso com ISO no meio da UI é fonte garantida
 * de gasto aparecendo no dia errado.
 */

const pad = (value: number) => String(value).padStart(2, '0')

/** ISO → "2026-08-03T14:30", formato aceito por `datetime-local`. */
export function toDateTimeLocalValue(iso: string): string {
  const date = new Date(iso)
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  )
}

/** Agora, no formato de `datetime-local` (RF-002-02). */
export function nowAsDateTimeLocal(): string {
  return toDateTimeLocalValue(new Date().toISOString())
}

/** "2026-08-03T14:30" (hora local) → ISO em UTC. */
export function fromDateTimeLocalValue(value: string): string {
  return new Date(value).toISOString()
}

/** Chave de agrupamento por dia local: "2026-08-03" (RF-002-09). */
export function dayKey(iso: string): string {
  const date = new Date(iso)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const dayFormatter = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: '2-digit',
  month: 'long',
})

const timeFormatter = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
})

/** Cabeçalho do grupo de dia: "Hoje", "Ontem" ou "segunda-feira, 03 de agosto". */
export function formatDayHeading(iso: string): string {
  const key = dayKey(iso)
  const today = dayKey(new Date().toISOString())
  const yesterday = dayKey(new Date(Date.now() - 86_400_000).toISOString())

  if (key === today) return 'Hoje'
  if (key === yesterday) return 'Ontem'
  return dayFormatter.format(new Date(iso))
}

export function formatTime(iso: string): string {
  return timeFormatter.format(new Date(iso))
}
