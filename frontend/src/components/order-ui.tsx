import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, Skeleton } from '@/components/ui/card'
import type { Order, OrderStatus } from '@/lib/contracts'
import { formatDate, formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {title}
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          {description}
        </p>
      </div>
      {action}
    </div>
  )
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
        {
          Pending: 'border-amber-200 bg-amber-50 text-amber-800',
          Processing: 'border-blue-200 bg-blue-50 text-blue-700',
          Completed: 'border-emerald-200 bg-emerald-50 text-emerald-700',
          Cancelled: 'border-slate-200 bg-slate-100 text-slate-600',
        }[status],
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {status}
    </span>
  )
}

export function ErrorState({
  title,
  error,
  retry,
}: {
  title: string
  error: Error
  retry?: () => void
}) {
  return (
    <div
      role="alert"
      className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-6"
    >
      <h2 className="font-semibold text-red-900">{title}</h2>
      <p className="text-sm text-red-800">{error.message}</p>
      {retry && (
        <Button variant="outline" onClick={retry}>
          Try again
        </Button>
      )}
    </div>
  )
}

export function OrdersLoading() {
  return (
    <div role="status" aria-label="Loading orders" className="space-y-5 p-6">
      <span className="sr-only">Loading orders…</span>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex gap-5">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-5 flex-1" />
          <Skeleton className="h-5 w-20" />
        </div>
      ))}
    </div>
  )
}

export function OrdersTable({ items }: { items: Order[] }) {
  return (
    <div className="overflow-x-auto">
      <table
        aria-label="Orders"
        className="w-full min-w-[820px] text-left text-sm"
      >
        <thead className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
          <tr>
            {[
              'Order ID',
              'Customer',
              'Total amount',
              'Currency',
              'Status',
              'Created (UTC)',
              '',
            ].map((heading) => (
              <th key={heading} scope="col" className="px-5 py-3.5">
                {heading || <span className="sr-only">Actions</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((order) => (
            <tr key={order.id} className="transition-colors hover:bg-muted/30">
              <td className="px-5 py-4 font-mono text-xs" title={order.id}>
                {order.id.slice(0, 8)}
              </td>
              <td
                className="max-w-56 truncate px-5 py-4 font-medium"
                title={order.customerName}
              >
                {order.customerName}
              </td>
              <td className="px-5 py-4 font-medium whitespace-nowrap tabular-nums">
                {formatMoney(order.totalAmount, order.currency)}
              </td>
              <td className="px-5 py-4 text-muted-foreground">
                {order.currency}
              </td>
              <td className="px-5 py-4">
                <StatusBadge status={order.status} />
              </td>
              <td className="px-5 py-4 whitespace-nowrap text-muted-foreground">
                {formatDate(order.createdAtUtc)}
              </td>
              <td className="px-5 py-4 text-right">
                <Link
                  className="font-medium whitespace-nowrap text-primary underline-offset-4 hover:underline"
                  to={`/orders/${order.id}`}
                  aria-label={`View order ${order.id.slice(0, 8)}`}
                >
                  View order <span aria-hidden="true">↗</span>
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function EmptyOrders({ filtered = false }: { filtered?: boolean }) {
  return (
    <div className="space-y-3 px-6 py-14 text-center">
      <div
        aria-hidden="true"
        className="mx-auto mb-4 flex size-12 items-center justify-center rounded-xl bg-muted text-xl"
      >
        ▤
      </div>
      <h2 className="font-semibold">
        {filtered ? 'No matching orders' : 'Your orders start here'}
      </h2>
      <p className="mx-auto max-w-sm text-sm leading-6 text-muted-foreground">
        {filtered
          ? 'Try another customer name or status, or clear the filters.'
          : 'Create your first order to start keeping track of customer orders in one place.'}
      </p>
      {!filtered && (
        <Button asChild className="mt-3">
          <Link to="/orders/new">Create your first order</Link>
        </Button>
      )}
    </div>
  )
}

export function Metric({
  label,
  value,
  description,
}: {
  label: string
  value: ReactNode
  description: string
}) {
  return (
    <Card className="space-y-3 p-6">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="text-3xl font-semibold tracking-tight tabular-nums">
        {value}
      </div>
      <p className="text-xs text-muted-foreground">{description}</p>
    </Card>
  )
}
