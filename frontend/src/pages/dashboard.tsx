import * as m from 'motion/react-m'
import { useQuery, useQueries } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useReducedMotion } from 'motion/react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/card'
import { Icon } from '@/components/icon'
import {
  EmptyOrders,
  ErrorState,
  Metric,
  OrdersLoading,
  OrdersTable,
  PageHeader,
  StatusBadge,
} from '@/components/order-ui'
import { getOrders } from '@/lib/api'
import { orderStatuses, type OrderFilters } from '@/lib/contracts'
import { formatNumber } from '@/lib/format'
import { orderKeys, useReadiness } from '@/lib/order-queries'

const recentFilters: OrderFilters = {
  page: 1,
  pageSize: 5,
  search: '',
  status: '',
  sort: 'newest',
}
const icons = ['clock', 'progress', 'check', 'close'] as const
const labelKeys = [
  'dashboard.pending',
  'dashboard.processing',
  'dashboard.completed',
  'dashboard.cancelled',
]

export function Dashboard() {
  const { t, i18n } = useTranslation()
  const reduced = useReducedMotion()
  const health = useReadiness()
  const recent = useQuery({
    queryKey: orderKeys.list(recentFilters),
    queryFn: ({ signal }) => getOrders(recentFilters, signal),
  })
  const statusQueries = useQueries({
    queries: orderStatuses.map((status) => {
      const filters = { ...recentFilters, pageSize: 1, status }
      return {
        queryKey: orderKeys.list(filters),
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          getOrders(filters, signal),
      }
    }),
  })
  const distributionReady = statusQueries.every((query) => query.isSuccess)
  const statusTotal = distributionReady
    ? statusQueries.reduce(
        (total, query) => total + (query.data?.totalCount ?? 0),
        0,
      )
    : 0
  const percentage = (count: number) =>
    new Intl.NumberFormat(i18n.language, {
      style: 'percent',
      maximumFractionDigits: 0,
    }).format(statusTotal ? count / statusTotal : 0)
  const circumference = 2 * Math.PI * 38
  let offset = 0
  return (
    <div className="enterprise-dashboard">
      <PageHeader
        title={t('dashboard.title')}
        description={t('dashboard.description')}
        action={
          <Button asChild>
            <Link to="/orders/new">{t('common.createAction')}</Link>
          </Button>
        }
      />
      <div className="dashboard-metrics">
        <Link className="metric-link" to="/orders">
          <Metric
            icon="orders"
            label={t('dashboard.total')}
            value={
              recent.isPending ? (
                <Skeleton className="h-10 w-16" />
              ) : recent.isError ? (
                '—'
              ) : (
                formatNumber(recent.data.totalCount)
              )
            }
            description={t('workspace.viewOrders')}
          />
        </Link>
        {orderStatuses.map((status, index) => {
          const query = statusQueries[index]!
          return (
            <Link
              className="metric-link"
              key={status}
              to={'/orders?status=' + status}
              data-status={status}
            >
              <Metric
                icon={icons[index]!}
                label={t(labelKeys[index]!)}
                value={
                  query.isPending ? (
                    <Skeleton className="h-10 w-16" />
                  ) : query.isError ? (
                    '—'
                  ) : (
                    formatNumber(query.data.totalCount)
                  )
                }
                description={t('workspace.viewOrders')}
              />
            </Link>
          )
        })}
      </div>
      <div className="dashboard-main">
        <section className="recent-panel">
          <div className="section-heading">
            <div>
              <h2>{t('dashboard.recent')}</h2>
              <p className="section-note">{t('dashboard.recentNote')}</p>
            </div>
            <Link className="text-link" to="/orders">
              {t('common.all')}
            </Link>
          </div>
          {recent.isPending ? (
            <OrdersLoading />
          ) : recent.isError ? (
            <ErrorState
              title={t('errors.recent')}
              error={recent.error}
              retry={() => void recent.refetch()}
            />
          ) : recent.data.items.length ? (
            <OrdersTable items={recent.data.items} />
          ) : (
            <EmptyOrders />
          )}
        </section>
        <div className="dashboard-side">
          <section
            className="distribution-panel"
            aria-label={t('dashboard.statusBreakdown')}
          >
            <h2>{t('dashboard.statusBreakdown')}</h2>
            <div className="distribution-visual">
              <svg
                className="distribution-chart"
                viewBox="0 0 100 100"
                aria-hidden="true"
              >
                <circle
                  className="chart-track"
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  strokeWidth="10"
                />
                {distributionReady &&
                  statusTotal > 0 &&
                  orderStatuses.map((status, index) => {
                    const count = statusQueries[index]?.data?.totalCount ?? 0
                    if (!count) return null
                    const length = (count / statusTotal) * circumference
                    const start = offset
                    offset += length
                    return (
                      <m.circle
                        key={status}
                        data-status={status}
                        cx="50"
                        cy="50"
                        r="38"
                        fill="none"
                        strokeWidth="10"
                        transform="rotate(-90 50 50)"
                        initial={false}
                        animate={{
                          strokeDasharray:
                            String(length) +
                            ' ' +
                            String(circumference - length),
                          strokeDashoffset: -start,
                        }}
                        transition={{ duration: reduced ? 0 : 0.2 }}
                      />
                    )
                  })}
                <text x="50" y="51" textAnchor="middle" className="chart-total">
                  {distributionReady ? formatNumber(statusTotal) : '—'}
                </text>
              </svg>
            </div>
            {distributionReady && statusTotal === 0 && (
              <p className="distribution-empty">{t('dashboard.noStatus')}</p>
            )}
            <div className="distribution-legend">
              {orderStatuses.map((status, index) => {
                const count = statusQueries[index]?.data?.totalCount
                return (
                  <Link to={'/orders?status=' + status} key={status}>
                    <StatusBadge status={status} />
                    <strong>
                      {distributionReady && count !== undefined
                        ? formatNumber(count)
                        : '—'}
                    </strong>
                    {distributionReady && statusTotal > 0 && (
                      <span className="distribution-percent">
                        {percentage(count ?? 0)}
                      </span>
                    )}
                  </Link>
                )
              })}
            </div>
          </section>
          <section className="system-card" aria-label={t('dashboard.system')}>
            <div className="system-heading">
              <h2>{t('dashboard.system')}</h2>
              <Button
                variant="ghost"
                size="sm"
                className="refresh-button"
                aria-label={t(
                  health.isFetching ? 'health.checking' : 'dashboard.check',
                )}
                title={t('dashboard.check')}
                disabled={health.isFetching}
                onClick={() => void health.refetch()}
              >
                <Icon name="refresh" />
              </Button>
            </div>
            {health.isError ? (
              <div className="system-error" role="alert">
                <strong>{t('health.unavailable')}</strong>
                <p>{t('dashboard.unavailable')}</p>
              </div>
            ) : (
              Object.entries(
                health.data?.checks ?? { sqlserver: '', rabbitmq: '' },
              ).map(([name, status]) => (
                <div key={name} className="dependency">
                  <span
                    className="dependency-dot"
                    data-state={status}
                    aria-hidden="true"
                  />
                  <span>
                    {name === 'sqlserver'
                      ? 'SQL Server'
                      : name === 'rabbitmq'
                        ? 'RabbitMQ'
                        : name}
                  </span>
                  <span className="dependency-state">
                    {status ? t('health.' + status) : t('health.checking')}
                  </span>
                </div>
              ))
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
