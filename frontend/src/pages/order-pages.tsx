import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
export { OrdersPage } from '@/pages/orders-page'
export { CreateOrderPage } from '@/pages/create-order-page'
export { OrderDetailsPage } from '@/pages/order-details-page'

export function NotFoundPage() {
  return (
    <Card className="mx-auto max-w-lg space-y-5 p-10 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-sm leading-6 text-muted-foreground">
        This address does not match an OrderFlow page.
      </p>
      <Button asChild variant="outline">
        <Link to="/">Back to dashboard</Link>
      </Button>
    </Card>
  )
}
