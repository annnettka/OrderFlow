import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { getReadiness } from '@/lib/api'

export function Dashboard() {
  const health = useQuery({
    queryKey: ['api', 'readiness'],
    queryFn: ({ signal }) => getReadiness(signal),
  })

  return (
    <div className="space-y-8">
      <section className="max-w-2xl space-y-3">
        <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
          Workspace overview
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
        <p className="leading-7 text-muted-foreground">
          OrderFlow brings orders and asynchronous notifications together. The
          platform foundation is ready for its first business workflow.
        </p>
      </section>
      <div className="grid gap-5 md:grid-cols-2">
        <section
          aria-labelledby="api-status"
          className="space-y-4 rounded-xl border border-border bg-card p-6"
        >
          <div className="flex items-center justify-between gap-4">
            <h2 id="api-status" className="font-semibold">
              API readiness
            </h2>
            <span
              role="status"
              className="rounded-full bg-muted px-3 py-1 text-xs"
            >
              {health.isPending
                ? 'Checking…'
                : health.isError
                  ? 'Unavailable'
                  : health.data.status}
            </span>
          </div>
          <p className="text-sm leading-6 text-muted-foreground">
            {health.isError
              ? 'Start the API, apply database migrations, and check SQL Server and RabbitMQ.'
              : 'Live readiness check for the Orders API, database schema, and message broker.'}
          </p>
          <Button
            variant="outline"
            size="sm"
            disabled={health.isFetching}
            onClick={() => void health.refetch()}
          >
            {health.isFetching ? 'Checking…' : 'Check again'}
          </Button>
        </section>
        <section className="space-y-4 rounded-xl border border-border bg-card p-6">
          <h2 className="font-semibold">Orders workspace</h2>
          <p className="text-sm leading-6 text-muted-foreground">
            Routes and validation boundaries are in place. Order creation,
            listing, and processing will be implemented next.
          </p>
          <Button asChild size="sm">
            <Link to="/orders">View orders workspace</Link>
          </Button>
        </section>
      </div>
    </div>
  )
}
