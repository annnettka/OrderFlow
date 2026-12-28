import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '@/App'
import type { Order, PagedOrders } from '@/lib/contracts'

const exampleOrder: Order = {
  id: 'f7a89daf-03dc-4e86-9adc-230a7691c001',
  customerName: 'Ada Industries',
  totalAmount: '120.50',
  currency: 'USD',
  status: 'Pending',
  createdAtUtc: '2026-12-01T12:00:00Z',
  updatedAtUtc: null,
}
const clients: QueryClient[] = []
afterEach(() => {
  for (const client of clients) client.clear()
  clients.length = 0
})
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}
function page(
  items: Order[],
  number = 1,
  totalCount = items.length,
): PagedOrders {
  return {
    items,
    page: number,
    pageSize: 10,
    totalCount,
    totalPages: Math.ceil(totalCount / 10),
    hasPreviousPage: number > 1,
    hasNextPage: number * 10 < totalCount,
  }
}
function mockApi(
  override?: (
    url: URL,
    init: RequestInit,
  ) => Response | Promise<Response> | undefined,
) {
  const fetchMock = vi.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input, 'http://localhost')
    const custom = override?.(url, init)
    if (custom) return await custom
    if (url.pathname === '/health/ready')
      return json({
        status: 'Healthy',
        checks: { sqlserver: 'Healthy', rabbitmq: 'Healthy' },
      })
    if (url.pathname === '/api/orders') return json(page([]))
    if (url.pathname === `/api/orders/${exampleOrder.id}`)
      return json(exampleOrder)
    return json({ title: 'Order not found.' }, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}
function renderApp(route = '/') {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity, gcTime: Infinity },
      mutations: { retry: false },
    },
  })
  clients.push(client)
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return client
}
async function fillOrder() {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Customer name'), '  Ada Industries  ')
  await user.type(screen.getByLabelText('Total amount'), '120.50')
  return user
}

describe('application routes', () => {
  it('shows real readiness and navigates to the orders workspace', async () => {
    mockApi()
    renderApp()
    await waitFor(() =>
      expect(screen.getAllByText('Healthy').length).toBeGreaterThan(0),
    )
    await userEvent.click(screen.getByRole('link', { name: 'Orders' }))
    expect(
      screen.getByRole('heading', { name: 'Orders', level: 1 }),
    ).toBeInTheDocument()
    expect(
      await screen.findByText('Your orders start here'),
    ).toBeInTheDocument()
  })
  it('explains an unavailable backend without fabricating metrics', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('network unavailable')),
    )
    renderApp()
    expect(
      await screen.findByText('Unavailable', { exact: true }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Start the API/)).toBeInTheDocument()
  })
  it.each([
    ['/orders/new', 'Create Order'],
    ['/orders/order-123', 'Order Details'],
    ['/missing', 'Page not found'],
  ])('renders %s', (route, title) => {
    mockApi()
    renderApp(route)
    expect(
      screen.getByRole('heading', { level: 1, name: title }),
    ).toBeInTheDocument()
  })
})

describe('orders workspace', () => {
  it('renders order data and an accessible view action', async () => {
    mockApi((url) =>
      url.pathname === '/api/orders' ? json(page([exampleOrder])) : undefined,
    )
    renderApp('/orders')
    const table = await screen.findByRole('table', { name: 'Orders' })
    expect(within(table).getByText('Ada Industries')).toBeInTheDocument()
    expect(within(table).getByText('$120.50')).toBeInTheDocument()
    expect(within(table).getByText('Pending')).toBeInTheDocument()
    await userEvent.click(
      within(table).getByRole('link', { name: /View order/ }),
    )
    expect(
      await screen.findByRole('heading', { name: 'Order Details' }),
    ).toBeInTheDocument()
    expect(
      await screen.findByText(exampleOrder.id, { selector: 'dd' }),
    ).toBeInTheDocument()
  })
  it('shows a loading state while the collection is pending', () => {
    mockApi((url) =>
      url.pathname === '/api/orders'
        ? new Promise<Response>(() => {})
        : undefined,
    )
    renderApp('/orders')
    expect(
      screen.getByRole('status', { name: 'Loading orders' }),
    ).toBeInTheDocument()
  })
  it('shows an API failure and lets the user retry', async () => {
    let failed = true
    mockApi((url) =>
      url.pathname === '/api/orders'
        ? failed
          ? json({ title: 'Service temporarily unavailable.' }, 503)
          : json(page([exampleOrder]))
        : undefined,
    )
    renderApp('/orders')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Service temporarily unavailable.',
    )
    failed = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(
      await screen.findByRole('table', { name: 'Orders' }),
    ).toHaveTextContent('Ada Industries')
  })
  it('passes pagination, status, search, and sort controls to the API', async () => {
    const fetchMock = mockApi((url) => {
      if (url.pathname !== '/api/orders') return undefined
      const number = Number(url.searchParams.get('page')) || 1
      const name = url.searchParams.get('search') || `Customer page ${number}`
      return json(page([{ ...exampleOrder, customerName: name }], number, 21))
    })
    renderApp('/orders')
    expect(await screen.findByText('Customer page 1')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Customer page 2')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'Pending')
    await userEvent.selectOptions(screen.getByLabelText('Sort by'), 'oldest')
    await userEvent.type(
      screen.getByLabelText('Search by customer name'),
      'Ada',
    )
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([input]) => {
          const url = new URL(input, 'http://localhost')
          return (
            url.searchParams.get('search') === 'Ada' &&
            url.searchParams.get('status') === 'Pending' &&
            url.searchParams.get('sort') === 'oldest' &&
            url.searchParams.get('page') === '1'
          )
        }),
      ).toBe(true),
    )
    expect(await screen.findByRole('cell', { name: 'Ada' })).toBeInTheDocument()
  })
})

describe('order creation', () => {
  it('validates required values before making a POST', async () => {
    const fetchMock = mockApi()
    renderApp('/orders/new')
    await userEvent.clear(screen.getByLabelText('Currency'))
    await userEvent.type(screen.getByLabelText('Currency'), 'US')
    await userEvent.click(screen.getByRole('button', { name: 'Create order' }))
    const summary = screen.getByRole('alert', {
      name: 'Check your order details',
    })
    expect(summary).toHaveTextContent(/Enter a customer name/)
    expect(summary).toHaveTextContent(/Enter a positive amount/)
    expect(summary).toHaveTextContent(/Enter a three-letter/)
    expect(screen.getByLabelText('Customer name')).toHaveFocus()
    expect(screen.getByLabelText('Customer name')).toHaveAccessibleDescription(
      'Enter a customer name between 1 and 200 characters.',
    )
    expect(
      fetchMock.mock.calls.some(([, init]) => init?.method === 'POST'),
    ).toBe(false)
  })
  it('focuses the first remaining invalid field on repeated submissions without stealing focus while editing', async () => {
    mockApi()
    renderApp('/orders/new')
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Create order' }))
    const firstSummary = screen.getByRole('alert', {
      name: 'Check your order details',
    })
    await user.type(screen.getByLabelText('Customer name'), 'Ada')
    expect(screen.getByLabelText('Customer name')).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Create order' }))
    expect(screen.getByLabelText('Total amount')).toHaveFocus()
    expect(screen.getByLabelText('Total amount')).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(screen.getByLabelText('Total amount')).toHaveAccessibleDescription(
      'Enter a positive amount with up to two decimal places. Use a dot as the decimal separator.',
    )
    expect(firstSummary).not.toBeInTheDocument()
    expect(
      screen.getByRole('alert', { name: 'Check your order details' }),
    ).toHaveTextContent(/Enter a positive amount/)
  })
  it('submits exact values, shows success, redirects, and refreshes a previously cached order list', async () => {
    let saved = false
    let submitted: unknown
    mockApi((url, init) => {
      if (url.pathname !== '/api/orders') return undefined
      if (init.method === 'POST') {
        saved = true
        submitted = JSON.parse(String(init.body))
        return json(exampleOrder, 201)
      }
      return json(page(saved ? [exampleOrder] : []))
    })
    renderApp('/orders')
    expect(
      await screen.findByText('Your orders start here'),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: '+ New order' }))
    const user = await fillOrder()
    await user.click(screen.getByRole('button', { name: 'Create order' }))
    expect(
      await screen.findByRole('heading', { name: 'Order Details' }),
    ).toBeInTheDocument()
    expect(
      await screen.findByText('Order created successfully.'),
    ).toBeInTheDocument()
    expect(submitted).toEqual({
      customerName: 'Ada Industries',
      totalAmount: '120.50',
      currency: 'USD',
    })
    await user.click(screen.getByRole('link', { name: /Back to orders/ }))
    expect(
      await screen.findByRole('table', { name: 'Orders' }),
    ).toHaveTextContent('Ada Industries')
  })
  it('prevents another submission while the request is pending', async () => {
    let resolve: ((response: Response) => void) | undefined
    const pending = new Promise<Response>((complete) => {
      resolve = complete
    })
    mockApi((_url, init) => (init.method === 'POST' ? pending : undefined))
    renderApp('/orders/new')
    const user = await fillOrder()
    await user.click(screen.getByRole('button', { name: 'Create order' }))
    expect(
      screen.getByRole('button', { name: 'Creating order…' }),
    ).toBeDisabled()
    resolve?.(json(exampleOrder, 201))
    expect(
      await screen.findByRole('heading', { name: 'Order Details' }),
    ).toBeInTheDocument()
  })
  it('refreshes an active cached list after leaving a pending submission without redirecting', async () => {
    let completePost!: (response: Response) => void
    const pending = new Promise<Response>((resolve) => {
      completePost = resolve
    })
    let saved = false
    mockApi((url, init) => {
      if (url.pathname !== '/api/orders') return undefined
      if (init.method === 'POST') return pending
      return json(page(saved ? [exampleOrder] : []))
    })
    renderApp('/orders')
    await screen.findByText('Your orders start here')
    await userEvent.click(screen.getByRole('link', { name: '+ New order' }))
    const user = await fillOrder()
    await user.click(screen.getByRole('button', { name: 'Create order' }))
    expect(screen.getByText(/submission will continue/)).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Cancel' }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Back to orders' }))
    expect(
      screen.getByRole('heading', { name: 'Orders', level: 1 }),
    ).toBeInTheDocument()
    await act(async () => {
      saved = true
      completePost(json(exampleOrder, 201))
    })
    expect(
      await screen.findByRole('table', { name: 'Orders' }),
    ).toHaveTextContent('Ada Industries')
    expect(
      screen.getByRole('heading', { name: 'Orders', level: 1 }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Order Details' }),
    ).not.toBeInTheDocument()
  })
  it.each([false, true])(
    'does not redirect after sidebar navigation, even if a new form is opened: %s',
    async (reopenForm) => {
      let completePost!: (response: Response) => void
      const pending = new Promise<Response>((resolve) => {
        completePost = resolve
      })
      mockApi((_url, init) => (init.method === 'POST' ? pending : undefined))
      const client = renderApp('/orders/new')
      const user = await fillOrder()
      await user.click(screen.getByRole('button', { name: 'Create order' }))
      await user.click(screen.getByRole('link', { name: 'Dashboard' }))
      if (reopenForm)
        await user.click(screen.getByRole('link', { name: 'Create Order' }))
      await act(async () => {
        completePost(json(exampleOrder, 201))
      })
      await screen.findByText('Order created successfully.')
      expect(
        client.getQueryData(['orders', 'detail', exampleOrder.id]),
      ).toEqual(exampleOrder)
      expect(
        screen.getByRole('heading', {
          name: reopenForm ? 'Create Order' : 'Dashboard',
          level: 1,
        }),
      ).toBeInTheDocument()
      if (reopenForm)
        expect(screen.getByLabelText('Customer name')).toHaveValue('')
    },
  )
  it('maps server validation errors back to the form', async () => {
    mockApi((_url, init) =>
      init.method === 'POST'
        ? json(
            {
              title: 'Request validation failed.',
              errors: {
                CustomerName: ['The API rejected this customer name.'],
              },
            },
            400,
          )
        : undefined,
    )
    renderApp('/orders/new')
    const user = await fillOrder()
    await user.click(screen.getByRole('button', { name: 'Create order' }))
    expect(
      await screen.findByText('The API rejected this customer name.', {
        selector: 'p',
      }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Customer name')).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(
      screen.getByRole('alert', { name: 'Check your order details' }),
    ).toHaveTextContent('The API rejected this customer name.')
    expect(screen.getByText('Request validation failed.')).toHaveTextContent(
      'Request validation failed.',
    )
  })
})

describe('order details', () => {
  it('renders customer, exact total, timestamps, and status from the API', async () => {
    mockApi()
    renderApp(`/orders/${exampleOrder.id}`)
    expect(
      await screen.findByText('Ada Industries', { selector: 'dd' }),
    ).toBeInTheDocument()
    expect(screen.getByText('$120.50')).toBeInTheDocument()
    expect(screen.getByText('No updates yet')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Back to orders/ }),
    ).toBeInTheDocument()
  })
  it('handles a missing order with useful navigation', async () => {
    mockApi()
    renderApp('/orders/missing')
    expect(
      await screen.findByRole('heading', { name: 'Order not found' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Return to orders' }),
    ).toBeInTheDocument()
  })
})
