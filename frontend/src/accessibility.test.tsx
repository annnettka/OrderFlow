import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from '@/App'
import { entrance } from '@/lib/motion'

const clients: QueryClient[] = []
afterEach(() => {
  clients.forEach((client) => client.clear())
  clients.length = 0
})
function renderApp() {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (input: string) =>
        new Response(
          JSON.stringify(
            input.includes('/health/')
              ? {
                  status: 'Healthy',
                  checks: { sqlserver: 'Healthy', rabbitmq: 'Healthy' },
                }
              : {
                  items: [],
                  page: 1,
                  pageSize: 10,
                  totalCount: 0,
                  totalPages: 0,
                  hasPreviousPage: false,
                  hasNextPage: false,
                },
          ),
        ),
    ),
  )
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  })
  clients.push(client)
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
it('keeps the complete workflow usable with reduced motion and removes entrance movement', async () => {
  const media = vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
    matches: query.includes('prefers-reduced-motion'),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }))
  const { container } = renderApp()
  expect(container.querySelector('.shell')).toHaveAttribute(
    'data-reduced-motion',
    'true',
  )
  expect(entrance(true).initial).toBe(false)
  expect(entrance(true).transition.duration).toBe(0)
  await userEvent.click(
    screen.getByRole('button', { name: 'Collapse sidebar' }),
  )
  expect(
    screen.getByRole('button', { name: 'Expand sidebar' }),
  ).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: 'Create Order' }))
  await userEvent.click(screen.getByRole('button', { name: 'Create order' }))
  expect(screen.getByLabelText('Customer name')).toHaveFocus()
  media.mockRestore()
})
it('traps mobile menu focus, closes with Escape and restores the trigger', async () => {
  renderApp()
  const user = userEvent.setup()
  const trigger = screen.getByRole('button', { name: 'Open navigation' })
  await user.click(trigger)
  const dialog = screen.getByRole('dialog', { name: 'Operations workspace' })
  expect(dialog).toContainElement(document.activeElement as HTMLElement)
  expect(
    within(dialog).getByRole('navigation', { name: 'Main navigation' }),
  ).toBeInTheDocument()
  for (let i = 0; i < 7; i++) {
    await user.tab()
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
  }
  await user.keyboard('{Escape}')
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  )
  expect(trigger).toHaveFocus()
})
it('closes mobile navigation after a route choice and preserves accessible active navigation', async () => {
  renderApp()
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Open navigation' }))
  await user.click(
    within(screen.getByRole('dialog')).getByRole('link', {
      name: 'Orders',
    }),
  )
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  )
  expect(
    screen.getByRole('heading', { name: 'Orders', level: 1 }),
  ).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Orders' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await user.click(screen.getByRole('button', { name: 'Open navigation' }))
  await user.click(
    within(screen.getByRole('dialog')).getByRole('link', {
      name: /^OrderFlow$/,
    }),
  )
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  )
  expect(
    screen.getByRole('heading', { name: 'Dashboard', level: 1 }),
  ).toBeInTheDocument()
})
it('supports keyboard language selection and returns focus to the selector', async () => {
  renderApp()
  const user = userEvent.setup()
  const trigger = screen.getByRole('button', { name: 'Language' })
  trigger.focus()
  await user.keyboard('{ArrowDown}')
  await screen.findByRole('menu')
  await user.keyboard('d{Enter}')
  await waitFor(() => expect(document.documentElement.lang).toBe('de'))
  expect(screen.getByRole('button', { name: 'Sprache' })).toHaveFocus()
})
