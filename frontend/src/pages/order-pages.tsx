import { Link, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'

function Placeholder({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <section className="max-w-2xl space-y-5">
      <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
        Planned workflow
      </p>
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="leading-7 text-muted-foreground">{description}</p>
      <div className="rounded-xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
        This route is a placeholder. No order data or business actions are
        available yet.
      </div>
      <Button variant="outline" asChild>
        <Link to="/">Back to dashboard</Link>
      </Button>
    </section>
  )
}

export function OrdersPage() {
  return (
    <Placeholder
      title="Orders"
      description="The order list, filtering, and pagination will be added with the read use case."
    />
  )
}

export function CreateOrderPage() {
  return (
    <Placeholder
      title="Create Order"
      description="The creation form will use the application's validated order input boundary."
    />
  )
}

export function OrderDetailsPage() {
  const { orderId } = useParams()
  return (
    <Placeholder
      title="Order Details"
      description={`The details view for order ${orderId ?? ''} is planned.`}
    />
  )
}

export function NotFoundPage() {
  return (
    <Placeholder
      title="Page not found"
      description="This address does not match an OrderFlow route."
    />
  )
}
