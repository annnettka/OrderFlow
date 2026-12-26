import { NavLink, Outlet } from 'react-router-dom'
import { cn } from '@/lib/utils'

export function Layout() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-background focus:p-4"
      >
        Skip to content
      </a>
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <NavLink
            to="/"
            className="flex items-center gap-3 font-semibold tracking-tight"
          >
            <span
              className="flex size-9 items-center justify-center rounded-lg bg-primary text-sm text-primary-foreground"
              aria-hidden="true"
            >
              OF
            </span>
            OrderFlow
          </NavLink>
          <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
            Foundation · v0.1
          </span>
        </div>
        <nav
          aria-label="Main navigation"
          className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-6 pb-3"
        >
          {[
            ['/', 'Dashboard'],
            ['/orders', 'Orders'],
            ['/orders/new', 'Create Order'],
          ].map(([to, label]) => (
            <NavLink
              key={to}
              to={to!}
              end
              className={({ isActive }) =>
                cn(
                  'rounded-md px-3 py-2 text-sm whitespace-nowrap transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring',
                  isActive
                    ? 'bg-muted font-medium text-foreground'
                    : 'text-muted-foreground',
                )
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-6 py-10" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="mx-auto max-w-6xl border-t border-border px-6 py-6 text-xs text-muted-foreground">
        An event-driven order processing platform. Business workflows are
        planned.
      </footer>
    </div>
  )
}
