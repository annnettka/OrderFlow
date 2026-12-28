import * as m from 'motion/react-m'
import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react'
import { Link, useLocation, useOutlet } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { AnimatePresence, useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { useReadiness } from '@/lib/order-queries'
import { entrance, motionTiming } from '@/lib/motion'
import { LanguageSelector } from '@/components/language-selector'
import { Icon } from '@/components/icon'
import { ThemeSelector } from '@/components/theme-selector'

export function Layout() {
  const { pathname } = useLocation()
  const outlet = useOutlet()
  const { t } = useTranslation()
  const readiness = useReadiness()
  const ready = readiness.data?.status === 'Healthy' && !readiness.isError
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const reduced = useReducedMotion()
  const current =
    pathname === '/'
      ? 'nav.dashboard'
      : pathname === '/orders/new'
        ? 'nav.create'
        : 'nav.orders'
  const pageTitle =
    pathname.startsWith('/orders/') && pathname !== '/orders/new'
      ? 'details.title'
      : current
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  useEffect(() => {
    document.title = `${t(pageTitle)} — OrderFlow`
  }, [pageTitle, t])
  const navigation = (compact = false, mobile = false) => (
    <nav className="main-nav" aria-label={t('nav.main')}>
      {(
        [
          { to: '/', key: 'nav.dashboard', icon: 'grid' },
          { to: '/orders', key: 'nav.orders', icon: 'orders' },
          { to: '/orders/new', key: 'nav.create', icon: 'plus' },
        ] as const
      ).map((item) => (
        <Link
          key={item.to}
          to={item.to}
          className="nav-link"
          aria-current={current === item.key ? 'page' : undefined}
          title={compact ? t(item.key) : undefined}
          onClick={() => setMobileOpen(false)}
        >
          {current === item.key && (
            <m.span
              className="navigation-indicator"
              layoutId={mobile ? 'mobile-navigation' : 'desktop-navigation'}
              transition={{ duration: reduced ? 0 : motionTiming.standard }}
              aria-hidden="true"
            />
          )}
          <Icon name={item.icon} />
          <span className={compact ? 'sr-only' : ''}>{t(item.key)}</span>
        </Link>
      ))}
    </nav>
  )
  const brand = (compact = false) => (
    <Link
      to="/"
      className="wordmark"
      aria-label="OrderFlow"
      onClick={() => setMobileOpen(false)}
    >
      {compact ? 'OF' : 'OrderFlow'}
      <span>.</span>
    </Link>
  )
  return (
    <div
      className="shell"
      data-reduced-motion={Boolean(reduced)}
      style={
        { '--sidebar-width': collapsed ? '80px' : undefined } as CSSProperties
      }
    >
      <a href="#main" className="skip-link">
        {t('a11y.skip')}
      </a>
      <m.aside
        className="sidebar"
        data-collapsed={collapsed}
        animate={{ width: collapsed ? 80 : 'var(--sidebar-width)' }}
        transition={{ duration: reduced ? 0 : motionTiming.standard }}
      >
        <div className="brand-area">{brand(collapsed)}</div>
        {navigation(collapsed)}
        <div className="sidebar-footer">
          {!collapsed && (
            <span className="demo-label">{t('shell.edition')}</span>
          )}
          <button
            className="collapse-button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={t(collapsed ? 'a11y.expand' : 'a11y.collapse')}
          >
            <Icon
              name="chevron"
              style={{ transform: collapsed ? undefined : 'rotate(180deg)' }}
            />
          </button>
        </div>
      </m.aside>
      <div className="shell-body">
        <header className="topbar">
          <div className="topbar-left">
            <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
              <Dialog.Trigger asChild>
                <button className="mobile-toggle" aria-label={t('a11y.menu')}>
                  <Icon name="menu" />
                </button>
              </Dialog.Trigger>
              <AnimatePresence>
                {mobileOpen && (
                  <Dialog.Portal forceMount>
                    <Dialog.Overlay forceMount asChild>
                      <m.div
                        className="mobile-overlay"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: reduced ? 0 : 0.18 }}
                      />
                    </Dialog.Overlay>
                    <Dialog.Content forceMount asChild>
                      <m.div
                        className="mobile-panel"
                        initial={reduced ? false : { x: -20, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        exit={{ x: reduced ? 0 : -16, opacity: 0 }}
                        transition={{ duration: reduced ? 0 : 0.2 }}
                      >
                        <div className="mobile-panel-header">
                          {brand()}
                          <Dialog.Close asChild>
                            <button
                              className="collapse-button"
                              aria-label={t('common.close')}
                            >
                              <Icon name="close" />
                            </button>
                          </Dialog.Close>
                        </div>
                        <Dialog.Title className="sr-only">
                          {t('shell.operations')}
                        </Dialog.Title>
                        <Dialog.Description className="sr-only">
                          {t('nav.main')}
                        </Dialog.Description>
                        {navigation(false, true)}
                        <p className="mobile-edition">{t('shell.edition')}</p>
                      </m.div>
                    </Dialog.Content>
                  </Dialog.Portal>
                )}
              </AnimatePresence>
            </Dialog.Root>
            <div className="breadcrumb">
              <strong>{t(pageTitle)}</strong>
            </div>
          </div>
          <div className="topbar-actions">
            <div className="health-indicator" role="status">
              <span
                className="health-dot"
                data-ready={ready}
                aria-hidden="true"
              />
              <span className="health-text" aria-hidden="true">
                {t(
                  readiness.isPending
                    ? 'health.checkingApi'
                    : ready
                      ? 'health.apiAvailable'
                      : 'health.apiUnavailable',
                )}
              </span>
              <span className="sr-only">
                {t(
                  readiness.isPending
                    ? 'health.checkingApi'
                    : ready
                      ? 'health.apiAvailable'
                      : 'health.apiUnavailable',
                )}
              </span>
            </div>
            <ThemeSelector />
            <LanguageSelector />
          </div>
        </header>
        <main id="main" tabIndex={-1} className="workspace">
          {/* Incoming transitions only: departing forms unmount immediately, preserving mutation navigation safety. */}
          <m.div key={pathname} {...entrance(reduced, motionTiming.page)}>
            {outlet}
          </m.div>
        </main>
      </div>
    </div>
  )
}
