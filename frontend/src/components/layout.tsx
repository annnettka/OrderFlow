import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useReadiness } from '@/lib/order-queries'
import { cn } from '@/lib/utils'

export function Layout() {
  const { pathname } = useLocation()
  const readiness = useReadiness()
  const ready = readiness.data?.status === 'Healthy' && !readiness.isError
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-card focus:p-4"
      >
        Skip to content
      </a>
      <aside className="border-b border-border bg-card lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:w-60 lg:flex-col lg:border-r lg:border-b-0">
        <div className="px-5 py-5 lg:px-7 lg:py-8">
          <NavLink
            to="/"
            className="inline-flex items-center gap-3 text-lg font-semibold tracking-tight"
          >
            <span
              aria-hidden="true"
              className="flex size-9 items-center justify-center rounded-lg bg-primary text-xs font-bold tracking-normal text-primary-foreground"
            >
              OF
            </span>
            OrderFlow
          </NavLink>
        </div>
        <div className="px-4 pb-4 lg:pt-3">
          <p className="mb-3 hidden px-3 text-[10px] font-semibold tracking-widest text-muted-foreground uppercase lg:block">
            Workspace
          </p>
          <nav
            aria-label="Main navigation"
            className="flex gap-1 overflow-x-auto lg:flex-col"
          >
            {[
              { to: '/', label: 'Dashboard', symbol: '◫' },
              { to: '/orders', label: 'Orders', symbol: '▤' },
              { to: '/orders/new', label: 'Create Order', symbol: '+' },
            ].map(({ to, label, symbol }) => (
              <NavLink
                key={to}
                to={to}
                end={to !== '/orders'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm whitespace-nowrap transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring',
                    isActive &&
                      !(to === '/orders' && pathname === '/orders/new')
                      ? 'bg-primary/8 font-medium text-primary'
                      : 'text-muted-foreground',
                  )
                }
              >
                <span
                  className="hidden w-4 text-center text-base lg:inline"
                  aria-hidden="true"
                >
                  {symbol}
                </span>
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="mt-auto hidden border-t border-border px-7 py-6 lg:block">
          <p className="text-xs font-medium">Order operations</p>
          <p className="mt-1 text-xs text-muted-foreground">
            One workspace for every order.
          </p>
        </div>
      </aside>
      <div className="lg:pl-60">
        <header className="flex min-h-18 flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-6 py-4 lg:px-9">
          <p className="text-sm text-muted-foreground">
            Workspace{' '}
            <span aria-hidden="true" className="px-2">
              /
            </span>
            <span className="font-medium text-foreground">
              Order management
            </span>
          </p>
          <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
            <span
              className={cn(
                'size-1.5 rounded-full',
                readiness.isPending
                  ? 'bg-slate-400'
                  : ready
                    ? 'bg-emerald-500'
                    : 'bg-amber-500',
              )}
              aria-hidden="true"
            />
            {readiness.isPending
              ? 'Checking API…'
              : ready
                ? 'API available'
                : 'API unavailable'}
          </div>
        </header>
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto max-w-[1440px] px-5 py-8 sm:px-6 lg:px-9 lg:py-9"
        >
          <Outlet />
        </main>
      </div>
    </div>
  )
}
