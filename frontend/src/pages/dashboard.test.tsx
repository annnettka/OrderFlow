import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from '@/App'
import { orderStatuses } from '@/lib/contracts'

const clients: QueryClient[] = []
afterEach(() => {
  clients.forEach((client) => client.clear())
  clients.length = 0
})

function dashboard(counts: number[], unavailableStatus?: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      const url = new URL(input, 'http://localhost')
      if (url.pathname === '/health/ready')
        return new Response(
          JSON.stringify({
            status: 'Healthy',
            checks: { sqlserver: 'Healthy', rabbitmq: 'Healthy' },
          }),
        )
      const status = url.searchParams.get('status')
      if (status === unavailableStatus)
        return new Response('{}', { status: 503 })
      const totalCount = status
        ? counts[
            orderStatuses.indexOf(status as (typeof orderStatuses)[number])
          ]!
        : counts.reduce((a, b) => a + b, 0)
      return new Response(
        JSON.stringify({
          items: [],
          page: 1,
          pageSize: Number(url.searchParams.get('pageSize')),
          totalCount,
          totalPages: Math.ceil(
            totalCount / Number(url.searchParams.get('pageSize')),
          ),
          hasPreviousPage: false,
          hasNextPage: totalCount > Number(url.searchParams.get('pageSize')),
        }),
      )
    }),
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

it('shows the actual status counts and proportions with functional filter links', async () => {
  const { container } = dashboard([2, 1, 1, 0])
  const distribution = screen.getByRole('region', { name: 'Orders by status' })
  await waitFor(() =>
    expect(
      within(distribution).getByRole('link', { name: /Pending/ }),
    ).toHaveTextContent('50%'),
  )
  expect(
    within(distribution).getByRole('link', { name: /Pending/ }),
  ).toHaveAttribute('href', '/orders?status=Pending')
  expect(
    within(distribution).getByRole('link', { name: /Processing/ }),
  ).toHaveTextContent('25%')
  expect(
    within(distribution).getByRole('link', { name: /Completed/ }),
  ).toHaveTextContent('25%')
  expect(
    within(distribution).getByRole('link', { name: /Cancelled/ }),
  ).toHaveTextContent('0%')
  expect(
    container.querySelectorAll('.distribution-chart circle[data-status]'),
  ).toHaveLength(3)
})

it('handles zero orders without invalid percentages or fabricated chart segments', async () => {
  const { container } = dashboard([0, 0, 0, 0])
  expect(await screen.findByText('No orders yet')).toBeInTheDocument()
  const distribution = screen.getByRole('region', { name: 'Orders by status' })
  expect(distribution).not.toHaveTextContent('%')
  expect(distribution).not.toHaveTextContent('NaN')
  expect(
    container.querySelectorAll('.distribution-chart circle[data-status]'),
  ).toHaveLength(0)
})

it('does not show a misleading complete distribution when a status query fails', async () => {
  const { container } = dashboard([2, 1, 1, 0], 'Processing')
  await screen.findByText('Your orders start here')
  await waitFor(() =>
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('status=Processing'),
      expect.anything(),
    ),
  )
  const distribution = screen.getByRole('region', { name: 'Orders by status' })
  expect(distribution).not.toHaveTextContent('%')
  expect(
    container.querySelectorAll('.distribution-chart circle[data-status]'),
  ).toHaveLength(0)
})
