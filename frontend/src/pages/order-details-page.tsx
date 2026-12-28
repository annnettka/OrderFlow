import * as m from 'motion/react-m'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useReducedMotion } from 'motion/react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/card'
import { ErrorState, PageHeader, StatusBadge } from '@/components/order-ui'
import { Icon } from '@/components/icon'
import { ApiError, getOrder } from '@/lib/api'
import { formatDate, formatMoney } from '@/lib/format'
import { orderKeys } from '@/lib/order-queries'
import { entrance } from '@/lib/motion'

export function OrderDetailsPage() {
  const { orderId = '' } = useParams()
  const { t } = useTranslation()
  const reduced = useReducedMotion()
  const order = useQuery({
    queryKey: orderKeys.detail(orderId),
    queryFn: ({ signal }) => getOrder(orderId, signal),
    retry: (count, error) =>
      !(error instanceof ApiError && error.status === 404) && count < 1,
  })
  const data = order.data
  return (
    <div className="focused-page">
      <Link to="/orders" className="text-link detail-back">
        <Icon name="arrow" className="back-icon" /> {t('common.back')}
      </Link>
      <PageHeader
        title={t('details.title')}
        description={t('details.description')}
      />
      {order.isPending ? (
        <div
          role="status"
          aria-label={t('loading.order')}
          className="detail-loading"
        >
          <Skeleton className="h-12 w-48" />
          <Skeleton className="h-6 w-64" />
          <Skeleton className="h-6 w-40" />
        </div>
      ) : order.isError ? (
        order.error instanceof ApiError && order.error.status === 404 ? (
          <div className="table-surface empty-state">
            <h2>{t('details.missing')}</h2>
            <p>{t('details.missingNote')}</p>
            <Button asChild variant="outline">
              <Link to="/orders">{t('details.return')}</Link>
            </Button>
          </div>
        ) : (
          <ErrorState
            title={t('errors.order')}
            error={order.error}
            retry={() => void order.refetch()}
          />
        )
      ) : (
        data && (
          <m.div className="detail-layout" {...entrance(reduced)}>
            <section className="detail-summary">
              <div className="detail-order-mark">
                <Icon name="orders" />
              </div>
              <div className="detail-summary-copy">
                <span className="detail-summary-label">
                  {t('common.customer')}
                </span>
                <dl>
                  <dt className="sr-only">{t('common.customer')}</dt>
                  <dd>{data.customerName}</dd>
                </dl>
                <StatusBadge status={data.status} />
              </div>
              <div className="detail-total">
                <h2>{t('details.total')}</h2>
                <p className="total-value">
                  {formatMoney(data.totalAmount, data.currency)}
                </p>
                <span className="currency-code">{data.currency}</span>
              </div>
            </section>
            <section className="detail-overview">
              <h2>{t('details.overview')}</h2>
              <dl>
                <div className="detail-item full">
                  <dt>{t('common.id')}</dt>
                  <dd className="identifier">{data.id}</dd>
                </div>
                <div className="detail-item">
                  <dt>{t('common.created')}</dt>
                  <dd>
                    <time dateTime={data.createdAtUtc}>
                      {formatDate(data.createdAtUtc)}
                    </time>
                  </dd>
                </div>
                <div className="detail-item">
                  <dt>{t('common.updated')}</dt>
                  <dd>
                    {data.updatedAtUtc ? (
                      <time dateTime={data.updatedAtUtc}>
                        {formatDate(data.updatedAtUtc)}
                      </time>
                    ) : (
                      t('common.noUpdates')
                    )}
                  </dd>
                </div>
              </dl>
            </section>
          </m.div>
        )
      )}
    </div>
  )
}
