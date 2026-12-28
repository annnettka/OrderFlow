import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useTranslation } from 'react-i18next'
export { OrdersPage } from '@/pages/orders-page'
export { CreateOrderPage } from '@/pages/create-order-page'
export { OrderDetailsPage } from '@/pages/order-details-page'

export function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <div className="empty-state table-surface">
      <h1 className="text-2xl font-semibold">{t('notFound.title')}</h1>
      <p className="text-sm leading-6 text-muted-foreground">
        {t('notFound.note')}
      </p>
      <Button asChild variant="outline">
        <Link to="/">{t('notFound.back')}</Link>
      </Button>
    </div>
  )
}
