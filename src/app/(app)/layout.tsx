import { AppHeader } from '@/components/AppHeader'
import { TabBar } from '@/components/TabBar'
import { TripProvider } from '@/hooks/useTripData'

/**
 * Casca das telas autenticadas. O `/login` fica fora deste grupo, por isso não
 * carrega o provider nem a navegação.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <TripProvider>
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
        <AppHeader />
        {/* pb dá espaço para a tab bar fixa não cobrir o fim do conteúdo. */}
        <main className="flex-1 px-4 pb-28 pt-4">{children}</main>
        <TabBar />
      </div>
    </TripProvider>
  )
}
