import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, Skeleton } from '@/components/ui/card'
import { ErrorState, PageHeader, StatusBadge } from '@/components/order-ui'
import { ApiError, getOrder } from '@/lib/api'
import { formatDate, formatMoney } from '@/lib/format'
import { orderKeys } from '@/lib/order-queries'

export function OrderDetailsPage() {
  const { orderId = '' } = useParams()
  const order = useQuery({
    queryKey: orderKeys.detail(orderId),
    queryFn: ({ signal }) => getOrder(orderId, signal),
    retry: (count, error) =>
      !(error instanceof ApiError && error.status === 404) && count < 1,
  })
  const data = order.data
  return (
    <div className="space-y-7">
      <Link
        to="/orders"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <span aria-hidden="true">←</span> Back to orders
      </Link>
      <PageHeader
        title="Order Details"
        description={
          data
            ? `Order ${data.id}`
            : 'Customer order information and current status.'
        }
        action={data && <StatusBadge status={data.status} />}
      />
      {order.isPending ? (
        <Card
          role="status"
          aria-label="Loading order"
          className="space-y-6 p-8"
        >
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-5 w-64" />
          <Skeleton className="h-5 w-40" />
        </Card>
      ) : order.isError ? (
        order.error instanceof ApiError && order.error.status === 404 ? (
          <Card className="space-y-4 p-10 text-center">
            <h2 className="text-lg font-semibold">Order not found</h2>
            <p className="text-sm text-muted-foreground">
              This order does not exist or the link is incorrect.
            </p>
            <Button asChild variant="outline">
              <Link to="/orders">Return to orders</Link>
            </Button>
          </Card>
        ) : (
          <ErrorState
            title="Unable to load order"
            error={order.error}
            retry={() => void order.refetch()}
          />
        )
      ) : (
        data && (
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
            <Card>
              <div className="border-b border-border p-6">
                <h2 className="font-semibold">Order overview</h2>
              </div>
              <dl className="grid gap-7 p-6 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium text-muted-foreground">
                    Order ID
                  </dt>
                  <dd className="mt-2 font-mono text-sm break-all">
                    {data.id}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">
                    Customer
                  </dt>
                  <dd className="mt-2 font-medium break-words">
                    {data.customerName}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">
                    Status
                  </dt>
                  <dd className="mt-2">
                    <StatusBadge status={data.status} />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">
                    Created (UTC)
                  </dt>
                  <dd className="mt-2 text-sm">
                    {formatDate(data.createdAtUtc)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted-foreground">
                    Last updated (UTC)
                  </dt>
                  <dd className="mt-2 text-sm">
                    {data.updatedAtUtc
                      ? formatDate(data.updatedAtUtc)
                      : 'No updates yet'}
                  </dd>
                </div>
              </dl>
            </Card>
            <Card className="space-y-4 p-6">
              <h2 className="font-semibold">Order total</h2>
              <p className="text-3xl font-semibold tracking-tight break-words tabular-nums">
                {formatMoney(data.totalAmount, data.currency)}
              </p>
              <p className="text-sm text-muted-foreground">{data.currency}</p>
              <div className="border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
                Amounts are recorded in the order currency.
              </div>
            </Card>
          </div>
        )
      )}
    </div>
  )
}
