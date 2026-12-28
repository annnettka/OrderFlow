import * as m from 'motion/react-m'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useReducedMotion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/card'
import { Icon } from '@/components/icon'
import type { Order, OrderStatus } from '@/lib/contracts'
import { ApiError } from '@/lib/api'
import { formatDate, formatMoney } from '@/lib/format'
import { entrance } from '@/lib/motion'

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
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        <p className="page-description">{description}</p>
      </div>
      {action && <div className="page-header-action">{action}</div>}
    </div>
  )
}
export function StatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useTranslation()
  return (
    <span className="status-label" data-status={status}>
      {t(`status.${status}`)}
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
  const { t, i18n } = useTranslation()
  let message = error.message
  if (i18n.language !== 'en') {
    const key =
      error instanceof ApiError && error.status === 0
        ? 'errors.network'
        : error instanceof ApiError && error.status === 502
          ? 'errors.response'
          : 'errors.request'
    message = t(key)
  }
  return (
    <div role="alert" className="error-state">
      <h2>{title}</h2>
      <p>{message}</p>
      {retry && (
        <Button variant="outline" className="mt-4" onClick={retry}>
          {t('common.retry')}
        </Button>
      )}
    </div>
  )
}
export function OrdersLoading() {
  const { t } = useTranslation()
  return (
    <div
      role="status"
      aria-label={t('loading.orders')}
      className="space-y-6 p-6"
    >
      <span className="sr-only">{t('loading.orders')}…</span>
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className="flex gap-6">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-5 flex-1" />
          <Skeleton className="h-5 w-20" />
        </div>
      ))}
    </div>
  )
}
export function OrdersTable({ items }: { items: Order[] }) {
  const { t } = useTranslation()
  const reduced = useReducedMotion()
  return (
    <div className="table-surface">
      <table className="orders-table" aria-label={t('nav.orders')} role="table">
        <thead role="rowgroup">
          <tr role="row">
            {['customer', 'id', 'amount', 'status', 'created', 'actions'].map(
              (key) => (
                <th
                  key={key}
                  scope="col"
                  role="columnheader"
                  className={key === 'amount' ? 'amount' : undefined}
                >
                  {key === 'actions' ? (
                    <span className="sr-only">{t('common.actions')}</span>
                  ) : (
                    t(`common.${key}`)
                  )}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {items.map((order) => (
            <m.tr key={order.id} role="row" {...entrance(reduced, 0.18)}>
              <td role="cell" className="customer">
                {order.customerName}
              </td>
              <td role="cell" className="order-id" title={order.id}>
                {order.id.slice(0, 8)}
              </td>
              <td role="cell" className="amount">
                <span>{formatMoney(order.totalAmount, order.currency)}</span>
                <small className="amount-currency">{order.currency}</small>
              </td>
              <td role="cell" className="status-cell">
                <StatusBadge status={order.status} />
              </td>
              <td role="cell" className="date">
                <time dateTime={order.createdAtUtc}>
                  {formatDate(order.createdAtUtc)}
                </time>
                <span className="mobile-date-zone" aria-hidden="true">
                  {' '}
                  UTC
                </span>
              </td>
              <td role="cell" className="row-action">
                <Link
                  to={`/orders/${order.id}`}
                  className="order-action"
                  aria-label={t('a11y.viewOrder', { id: order.id.slice(0, 8) })}
                  title={t('common.view')}
                >
                  <Icon name="arrow" />
                </Link>
              </td>
            </m.tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
export function EmptyOrders({ filtered = false }: { filtered?: boolean }) {
  const { t } = useTranslation()
  const reduced = useReducedMotion()
  return (
    <m.div className="empty-state" {...entrance(reduced)}>
      <div className="empty-icon" aria-hidden="true">
        <Icon name="orders" />
      </div>
      <h2>{t(filtered ? 'empty.filtered' : 'empty.first')}</h2>
      <p>{t(filtered ? 'empty.filteredNote' : 'empty.firstNote')}</p>
      {!filtered && (
        <Button asChild>
          <Link to="/orders/new">{t('empty.action')}</Link>
        </Button>
      )}
    </m.div>
  )
}
export function Metric({
  label,
  value,
  description,
  icon,
}: {
  label: string
  value: ReactNode
  description: string
  icon: 'orders' | 'clock' | 'progress' | 'check' | 'close'
}) {
  return (
    <div className="metric">
      <p className="metric-label">
        {label}
        <span className="metric-icon">
          <Icon name={icon} />
        </span>
      </p>
      <div className="metric-value">{value}</div>
      <p className="metric-note">{description}</p>
    </div>
  )
}
