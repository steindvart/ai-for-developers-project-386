import { CalendarClock } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router'
import { cn } from '@/lib/utils'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'rounded-md px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted',
    isActive ? 'text-foreground' : 'text-muted-foreground',
  )

export function Layout() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <CalendarClock className="size-5 text-primary" aria-hidden />
            Запись на звонок
          </Link>
          <nav className="flex items-center gap-1" aria-label="Основная навигация">
            <NavLink to="/book" className={navLinkClass}>
              Записаться
            </NavLink>
            <NavLink to="/admin" className={navLinkClass}>
              Для владельца
            </NavLink>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">
        <Outlet />
      </main>
    </div>
  )
}
