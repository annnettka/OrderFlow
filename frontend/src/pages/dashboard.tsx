import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, Skeleton } from '@/components/ui/card'
import {
  EmptyOrders,
  ErrorState,
  Metric,
  OrdersLoading,
  OrdersTable,
  PageHeader,
} from '@/components/order-ui'
import { getOrders } from '@/lib/api'
import type { OrderFilters } from '@/lib/contracts'
import { orderKeys, useReadiness } from '@/lib/order-queries'

const recentFilters: OrderFilters = {
  page: 1,
  pageSize: 5,
  search: '',
  status: '',
  sort: 'newest',
}
const pendingFilters: OrderFilters = {
  ...recentFilters,
  pageSize: 1,
  status: 'Pending',
}

export function Dashboard() {
  const health = useReadiness()
  const recent = useQuery({
    queryKey: orderKeys.list(recentFilters),
    queryFn: ({ signal }) => getOrders(recentFilters, signal),
  })
  const pending = useQuery({
    queryKey: orderKeys.list(pendingFilters),
    queryFn: ({ signal }) => getOrders(pendingFilters, signal),
  })
  return (
    <div className="space-y-7">
      <PageHeader
        title="Dashboard"
        description="Keep track of customer orders and platform availability."
        action={
          <Button asChild>
            <Link to="/orders/new">+ Create an order</Link>
          </Button>
        }
      />
      <div className="grid gap-4 md:grid-cols-3">
        <Metric
          label="Total orders"
          value={
            recent.isPending ? (
              <Skeleton className="h-9 w-16" />
            ) : recent.isError ? (
              '—'
            ) : (
              recent.data.totalCount.toLocaleString()
            )
          }
          description="All recorded customer orders"
        />
        <Metric
          label="Pending orders"
          value={
            pending.isPending ? (
              <Skeleton className="h-9 w-16" />
            ) : pending.isError ? (
              '—'
            ) : (
              pending.data.totalCount.toLocaleString()
            )
          }
          description="Orders with Pending status"
        />
        <Metric
          label="API readiness"
          value={
            <span
              role="status"
              className={health.isError ? 'text-amber-700' : 'text-primary'}
            >
              {health.isPending
                ? 'Checking…'
                : health.isError
                  ? 'Unavailable'
                  : health.data.status}
            </span>
          }
          description="Live SQL Server and RabbitMQ check"
        />
      </div>
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-5">
          <div>
            <h2 className="font-semibold">Recent orders</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Your five most recently created orders
            </p>
          </div>
          <Link
            className="text-sm font-medium text-primary hover:underline"
            to="/orders"
          >
            View all orders →
          </Link>
        </div>
        {recent.isPending ? (
          <OrdersLoading />
        ) : recent.isError ? (
          <div className="p-5">
            <ErrorState
              title="Unable to load recent orders"
              error={recent.error}
              retry={() => void recent.refetch()}
            />
          </div>
        ) : recent.data.items.length ? (
          <OrdersTable items={recent.data.items} />
        ) : (
          <EmptyOrders />
        )}
      </Card>
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold">System readiness</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Availability of the Orders API dependencies.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={health.isFetching}
            onClick={() => void health.refetch()}
          >
            {health.isFetching ? 'Checking…' : 'Check again'}
          </Button>
        </div>
        {health.isError ? (
          <p className="mt-5 rounded-lg bg-amber-50 p-4 text-sm leading-6 text-amber-800">
            Start the API, apply database migrations, and check SQL Server and
            RabbitMQ.
          </p>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {Object.entries(health.data?.checks ?? {}).map(([name, status]) => (
              <div
                key={name}
                className="flex items-center justify-between gap-4 rounded-lg border border-border px-4 py-3 text-sm"
              >
                <span className="font-medium">
                  {name === 'sqlserver'
                    ? 'SQL Server'
                    : name === 'rabbitmq'
                      ? 'RabbitMQ'
                      : name}
                </span>
                <span className="text-xs text-primary">{status}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
