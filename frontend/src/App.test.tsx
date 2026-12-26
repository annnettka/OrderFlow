import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { App } from '@/App'

function renderApp(route = '/') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return client
}

describe('application routes', () => {
  it('shows real API readiness and navigates to the orders placeholder', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ status: 'Healthy', checks: {} })),
        ),
    )
    const client = renderApp()
    expect(await screen.findByText('Healthy')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Orders' }))
    expect(
      screen.getByRole('heading', { name: 'Orders', level: 1 }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/No order data or business actions/),
    ).toBeInTheDocument()
    client.clear()
  })

  it('explains an unavailable backend without showing mock data', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('network unavailable')),
    )
    const client = renderApp()
    expect(await screen.findByText('Unavailable')).toBeInTheDocument()
    expect(screen.getByText(/Start the API/)).toBeInTheDocument()
    client.clear()
  })

  it.each([
    ['/orders/new', 'Create Order'],
    ['/orders/order-123', 'Order Details'],
    ['/missing', 'Page not found'],
  ])('renders %s', (route, title) => {
    const client = renderApp(route)
    expect(
      screen.getByRole('heading', { level: 1, name: title }),
    ).toBeInTheDocument()
    client.clear()
  })
})
