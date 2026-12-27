import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/input'
import {
  EmptyOrders,
  ErrorState,
  OrdersLoading,
  OrdersTable,
  PageHeader,
} from '@/components/order-ui'
import { getOrders } from '@/lib/api'
import {
  orderStatuses,
  type OrderFilters,
  type OrderStatus,
} from '@/lib/contracts'
import { orderKeys } from '@/lib/order-queries'

export function OrdersPage() {
  const [parameters, setParameters] = useSearchParams()
  const status = parameters.get('status') ?? ''
  const filters: OrderFilters = {
    page: Math.max(1, Number(parameters.get('page')) || 1),
    pageSize: [10, 20, 50].includes(Number(parameters.get('pageSize')))
      ? Number(parameters.get('pageSize'))
      : 10,
    search: parameters.get('search') ?? '',
    status: orderStatuses.includes(status as OrderStatus)
      ? (status as OrderStatus)
      : '',
    sort: parameters.get('sort') === 'oldest' ? 'oldest' : 'newest',
  }
  const orders = useQuery({
    queryKey: orderKeys.list(filters),
    queryFn: ({ signal }) => getOrders(filters, signal),
    placeholderData: keepPreviousData,
  })
  function change(name: string, value: string, resetPage = true) {
    const next = new URLSearchParams(parameters)
    if (value) next.set(name, value)
    else next.delete(name)
    if (resetPage) next.delete('page')
    setParameters(next, { replace: name === 'search' })
  }
  const data = orders.data
  const filtered = Boolean(filters.search || filters.status)

  return (
    <div className="space-y-7">
      <PageHeader
        title="Orders"
        description="Search, review, and manage your customer orders."
        action={
          <Button asChild>
            <Link to="/orders/new">+ New order</Link>
          </Button>
        }
      />
      <Card aria-label="Orders workspace" className="overflow-hidden">
        <div className="flex flex-wrap items-end gap-3 border-b border-border p-5">
          <div className="min-w-48 flex-1">
            <label
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
              htmlFor="order-search"
            >
              Search by customer name
            </label>
            <Input
              id="order-search"
              type="search"
              maxLength={200}
              placeholder="Search customers…"
              value={filters.search}
              onChange={(event) => change('search', event.target.value)}
            />
          </div>
          <div className="w-40">
            <label
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
              htmlFor="status-filter"
            >
              Status
            </label>
            <Select
              id="status-filter"
              value={filters.status}
              onChange={(event) => change('status', event.target.value)}
            >
              <option value="">All statuses</option>
              {orderStatuses.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </Select>
          </div>
          <div className="w-40">
            <label
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
              htmlFor="sort-orders"
            >
              Sort by
            </label>
            <Select
              id="sort-orders"
              value={filters.sort}
              onChange={(event) => change('sort', event.target.value)}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </Select>
          </div>
          {filtered && (
            <Button variant="ghost" onClick={() => setParameters({})}>
              Clear filters
            </Button>
          )}
        </div>
        <div aria-busy={orders.isFetching}>
          {orders.isPending ? (
            <OrdersLoading />
          ) : orders.isError ? (
            <div className="p-5">
              <ErrorState
                title="Unable to load orders"
                error={orders.error}
                retry={() => void orders.refetch()}
              />
            </div>
          ) : (
            data &&
            (data.items.length ? (
              <OrdersTable items={data.items} />
            ) : (
              <EmptyOrders filtered={filtered} />
            ))
          )}
        </div>
        {data && !orders.isError && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border px-5 py-4 text-sm">
            <p className="text-muted-foreground" aria-live="polite">
              {orders.isFetching
                ? 'Updating orders…'
                : data.totalCount
                  ? `Showing ${(data.page - 1) * data.pageSize + 1}–${Math.min(data.page * data.pageSize, data.totalCount)} of ${data.totalCount} orders`
                  : '0 orders'}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="page-size"
                className="text-xs text-muted-foreground"
              >
                Rows
              </label>
              <Select
                id="page-size"
                className="h-9 w-18"
                value={filters.pageSize}
                onChange={(event) => change('pageSize', event.target.value)}
              >
                {[10, 20, 50].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </Select>
              <span className="text-xs text-muted-foreground">
                Page {data.page} of {Math.max(1, data.totalPages)}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={!data.hasPreviousPage || orders.isFetching}
                onClick={() => change('page', String(filters.page - 1), false)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!data.hasNextPage || orders.isFetching}
                onClick={() => change('page', String(filters.page + 1), false)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}
