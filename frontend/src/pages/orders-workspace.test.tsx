import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from '@/App'
import { tableStorageKey, viewStorageKey } from '@/lib/workspace'

const clients: QueryClient[] = []
afterEach(() => {
  clients.forEach((client) => client.clear())
  clients.length = 0
  vi.restoreAllMocks()
})
const orders = Array.from({ length: 3 }, (_, i) => ({
  id: 'f7a89daf-03dc-4e86-9adc-230a7691c00' + (i + 1),
  customerName: ['Ada', 'Grace', 'Linus'][i],
  totalAmount: '9007199254740993.01',
  currency: i === 2 ? 'USD' : 'EUR',
  status: 'Pending',
  createdAtUtc: '2026-12-01T12:00:00Z',
  updatedAtUtc: null,
}))
function Location() {
  const location = useLocation()
  return (
    <output data-testid="route">{location.pathname + location.search}</output>
  )
}
function renderWorkspace(route = '/orders') {
  const fetchMock = vi.fn(async (input: string) => {
    const url = new URL(input, 'http://localhost')
    if (url.pathname === '/health/ready')
      return new Response(
        JSON.stringify({
          status: 'Healthy',
          checks: { sqlserver: 'Healthy', rabbitmq: 'Healthy' },
        }),
      )
    const page = Number(url.searchParams.get('page')) || 1
    const pageSize = Number(url.searchParams.get('pageSize')) || 10
    const filtered = url.searchParams.get('currency')
      ? orders.filter((o) => o.currency === url.searchParams.get('currency'))
      : orders
    return new Response(
      JSON.stringify({
        items: filtered.slice((page - 1) * pageSize, page * pageSize),
        page,
        pageSize,
        totalCount: filtered.length,
        totalPages: Math.ceil(filtered.length / pageSize),
        hasPreviousPage: page > 1,
        hasNextPage: page * pageSize < filtered.length,
      }),
    )
  })
  vi.stubGlobal('fetch', fetchMock)
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  })
  clients.push(client)
  const rendered = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <App />
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { ...rendered, fetchMock }
}

it('applies currency and UTC dates as server query parameters and removes active filter chips', async () => {
  const { fetchMock } = renderWorkspace('/orders?page=2')
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Filters' }))
  const dialog = screen.getByRole('dialog', { name: 'Filters' })
  expect(dialog).toHaveTextContent('before pagination')
  await user.type(within(dialog).getByLabelText('Currency'), 'EUR')
  fireEvent.change(within(dialog).getByLabelText('Created from (UTC)'), {
    target: { value: '2026-12-01' },
  })
  fireEvent.change(within(dialog).getByLabelText('Created to (UTC)'), {
    target: { value: '2026-12-31' },
  })
  await user.click(
    within(dialog).getByRole('button', { name: 'Apply filters' }),
  )
  await waitFor(() =>
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(
        /currency=EUR.*createdFrom=2026-12-01.*createdTo=2026-12-31/,
      ),
      expect.anything(),
    ),
  )
  expect(screen.getByTestId('route')).not.toHaveTextContent('page=2')
  await user.click(
    screen.getByRole('button', { name: 'Remove filter: Currency' }),
  )
  expect(screen.getByTestId('route')).not.toHaveTextContent('currency=')
  await user.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(screen.getByTestId('route')).toHaveTextContent(/^\/orders$/)
})

it('rejects invalid date ranges with focus and an accessible error before requesting data', async () => {
  const { fetchMock } = renderWorkspace()
  const user = userEvent.setup()
  await screen.findByRole('table', { name: 'Orders' })
  await user.click(screen.getByRole('button', { name: 'Filters' }))
  fireEvent.change(screen.getByLabelText('Created from (UTC)'), {
    target: { value: '2026-12-31' },
  })
  fireEvent.change(screen.getByLabelText('Created to (UTC)'), {
    target: { value: '2026-12-01' },
  })
  const calls = fetchMock.mock.calls.length
  await user.click(screen.getByRole('button', { name: 'Apply filters' }))
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Check the currency and date range',
  )
  expect(screen.getByLabelText('Created to (UTC)')).toHaveFocus()
  expect(fetchMock).toHaveBeenCalledTimes(calls)
})

it('selects only the current page, copies exact IDs, exports exact CSV, and clears selection on paging', async () => {
  const user = userEvent.setup()
  const copy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
  const createUrl = vi.fn().mockReturnValue('blob:test')
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = createUrl
      static revokeObjectURL = vi.fn()
    },
  )
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(() => {})
  renderWorkspace('/orders?pageSize=2')
  await screen.findByText('Ada')
  await user.click(
    screen.getByRole('checkbox', { name: 'Select order ' + orders[0]!.id }),
  )
  expect(
    screen.getByRole('checkbox', { name: 'Select all orders on this page' }),
  ).toBePartiallyChecked()
  await user.click(
    screen.getByRole('checkbox', { name: 'Select all orders on this page' }),
  )
  expect(screen.getByText('2 orders selected on this page')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Copy selected IDs' }))
  expect(copy).toHaveBeenCalledWith(
    orders
      .slice(0, 2)
      .map((o) => o.id)
      .join('\n'),
  )
  await user.click(screen.getByRole('button', { name: 'Export selected CSV' }))
  expect(createUrl).toHaveBeenCalledWith(expect.any(Blob))
  expect(click).toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Go to page 2' }))
  await screen.findByText('Linus')
  expect(
    screen.queryByRole('button', { name: 'Copy selected IDs' }),
  ).not.toBeInTheDocument()
  expect(
    screen.getByRole('checkbox', { name: 'Select all orders on this page' }),
  ).not.toBeChecked()
})

it('persists column visibility, density and grouping while clearly limiting groups to the page', async () => {
  const user = userEvent.setup()
  const result = renderWorkspace()
  await screen.findByText('Ada')
  await user.selectOptions(screen.getByLabelText('Density'), 'compact')
  await user.selectOptions(screen.getByLabelText('Group by'), 'currency')
  expect(screen.getByRole('table')).toHaveAttribute('data-density', 'compact')
  expect(
    screen.getByText('Groups and selections apply to the current page only.'),
  ).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Columns' }))
  await user.click(screen.getByRole('menuitemcheckbox', { name: 'Order ID' }))
  await user.keyboard('{Escape}')
  expect(
    within(screen.getByRole('table')).queryByRole('columnheader', {
      name: 'Order ID',
    }),
  ).not.toBeInTheDocument()
  expect(JSON.parse(localStorage.getItem(tableStorageKey)!)).toMatchObject({
    density: 'compact',
    group: 'currency',
  })
  result.unmount()
  renderWorkspace()
  await screen.findByText('Ada')
  expect(screen.getByLabelText('Density')).toHaveValue('compact')
  expect(screen.getByLabelText('Group by')).toHaveValue('currency')
})

it('saves, applies, favorites, renames and deletes an explicitly local personal view', async () => {
  const user = userEvent.setup()
  const result = renderWorkspace(
    '/orders?status=Pending&currency=EUR&sort=oldest',
  )
  await screen.findByText('Ada')
  await user.click(screen.getByRole('button', { name: 'Save view' }))
  await user.type(screen.getByLabelText('View name'), 'EUR review')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  )
  expect(
    JSON.parse(localStorage.getItem(viewStorageKey)!)[0].filters,
  ).toMatchObject({ currency: 'EUR', status: 'Pending', sort: 'oldest' })
  await user.click(screen.getByRole('button', { name: /^Saved views/ }))
  await user.click(screen.getByRole('menuitem', { name: 'Manage views' }))
  expect(screen.getByRole('dialog')).toHaveTextContent(
    'No shared or synchronized views',
  )
  await user.click(screen.getByRole('button', { name: 'Favorite EUR review' }))
  await user.click(screen.getByRole('button', { name: 'Rename EUR review' }))
  const name = screen.getByLabelText('View name')
  expect(name).toHaveFocus()
  await user.clear(name)
  await user.type(name, 'Euro orders')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  )
  result.unmount()
  renderWorkspace()
  await screen.findByText('Ada')
  await user.click(screen.getByRole('button', { name: 'Euro orders' }))
  expect(screen.getByTestId('route')).toHaveTextContent('currency=EUR')
  expect(screen.getByTestId('route')).toHaveTextContent('sort=oldest')
  await user.click(screen.getByRole('button', { name: /^Saved views/ }))
  await user.click(screen.getByRole('menuitem', { name: 'Manage views' }))
  await user.click(screen.getByRole('button', { name: 'Delete Euro orders' }))
  expect(screen.getByRole('dialog')).toHaveTextContent(
    'Orders are not affected',
  )
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Delete view',
    }),
  )
  expect(JSON.parse(localStorage.getItem(viewStorageKey)!)).toEqual([])
})

it('keeps the save dialog open when local persistence fails', async () => {
  const user = userEvent.setup()
  renderWorkspace()
  await user.click(screen.getByRole('button', { name: 'Save view' }))
  await user.type(screen.getByLabelText('View name'), 'Local')
  const storage = vi
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(() => {
      throw new Error('quota')
    })
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  expect(
    await screen.findByText(
      'Browser storage is unavailable. Changes may not survive a reload.',
    ),
  ).toBeInTheDocument()
  storage.mockRestore()
})

it('uses predefined status views and resets all query filters to the default', async () => {
  const user = userEvent.setup()
  renderWorkspace('/orders?search=Ada&currency=EUR&sort=oldest&page=2')
  await user.click(screen.getByRole('button', { name: 'Completed' }))
  expect(screen.getByTestId('route')).toHaveTextContent(
    '/orders?status=Completed',
  )
  await user.click(screen.getByRole('button', { name: 'All orders' }))
  expect(screen.getByTestId('route')).toHaveTextContent(/^\/orders$/)
})

it('recognizes matching predefined views from dashboard links and quick status changes', async () => {
  const user = userEvent.setup()
  renderWorkspace('/orders?status=Pending')
  expect(screen.getByRole('button', { name: 'Pending' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await user.selectOptions(screen.getByLabelText('Status'), 'Completed')
  expect(screen.getByRole('button', { name: 'Completed' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await user.selectOptions(screen.getByLabelText('Status'), '')
  expect(screen.getByRole('button', { name: 'All orders' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})
