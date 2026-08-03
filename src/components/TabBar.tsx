'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

/**
 * Navegação principal fixa no rodapé — padrão de app nativo, alcançável com o
 * polegar. O `pb-safe-b` respeita a área da barra de gestos do iPhone.
 */

const TABS = [
  { href: '/', label: 'Resumo', icon: '📊' },
  { href: '/gastos', label: 'Gastos', icon: '🧾' },
  { href: '/pessoas', label: 'Pessoas', icon: '👥' },
  { href: '/acerto', label: 'Acerto', icon: '🤝' },
] as const

export function TabBar() {
  const pathname = usePathname()

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur">
      <ul className="mx-auto flex max-w-lg pb-safe-b">
        {TABS.map((tab) => {
          const active =
            tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href)
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={`flex touch-target flex-col items-center gap-0.5 py-2 text-xs font-medium transition ${
                  active ? 'text-brand-600' : 'text-slate-500'
                }`}
              >
                <span className="text-xl leading-none" aria-hidden>
                  {tab.icon}
                </span>
                {tab.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
