# Architecture decisions

## Service and layer boundaries

- Orders owns its domain and SQL schema. EF Core stays in Infrastructure; entities have no persistence dependencies.
- Application owns DTO validation and future use cases. No generic repository, mediator, or unused application port is introduced. Add a narrow port only when a concrete use case needs it, with Infrastructure implementing that port.
- API composes dependencies and adapts HTTP errors to ProblemDetails. There are no public order write/read endpoints yet.
- Notifications is an independent process and references Contracts plus the reusable Messaging library. It must never reach into Orders' domain, application, or database.
- Contracts are transport-neutral, immutable wire DTOs. `OrderCreated.EventType` identifies V1. `EventId` is for future deduplication, `OrderId` is the cross-service identifier, and `OccurredAtUtc` is UTC. Customer names are intentionally absent.
- Messaging is technical plumbing only. It does not reference internal service layers or register business consumers. The owner manages one connection per host; future publishers/consumers should own their separate channels and honor cancellation.

The unit architecture test enforces the production reference graph and dependency-free Domain/Contracts projects. A solution build additionally rejects reference cycles.

## Database

The initial migration creates only the Orders table and its constraints/index. Domain creation requires UTC and a positive, exactly representable two-decimal amount. SQL datetime2 does not retain DateTimeKind; EF conversions restore UTC kind on reads. No state transition, write use case, update endpoint, or optimistic concurrency mechanism is implemented yet.

Migration application is explicit (`--migrate` or EF CLI). API readiness requires database connectivity and no pending migrations, while liveness intentionally ignores external dependencies. Readiness JSON exposes dependency status, not exception or connection details.

## Future event delivery

These are intended boundaries, **not implemented workflows**:

1. The create-order use case saves the order and an outbox event atomically in the Orders database. Define the application persistence boundary when implementing that transaction. Do not perform an uncoordinated database/broker dual write.
2. A dispatcher claims pending outbox rows, publishes durable, versioned messages using publisher confirms, and records publication. Recovery after a crash can publish duplicates; the delivery guarantee is at least once.
3. The consumer acknowledges only after its durable work succeeds. Add an inbox/idempotency record keyed by EventId and make the state change and deduplication record atomic. External notification delivery will need a separate idempotency strategy.
4. Define queues, exchanges, routing keys, bounded retry/backoff, poison-message handling, and dead-letter topology together with the first consumer. Invalid contracts should not enter an infinite requeue loop.
5. Extend integration tests to cover broker/database interruptions, dispatcher recovery, duplicate delivery, cancellation, and retry exhaustion as those behaviors are implemented.

No outbox/inbox table, publisher, queue declaration, consumer, retry handler, DLQ, or notification sender exists today. Client transport recovery is enabled, and topology recovery is disabled until topology ownership is defined. The worker only monitors connection availability and waits for graceful shutdown.

## Frontend

React Router owns the Dashboard, Orders, Create Order, and Order Details routes. TanStack Query owns readiness fetching and cancellation. The API origin is a public build-time value; Docker defaults to same-origin proxying and Vite supplies a development proxy. The shadcn/ui Button is locally owned source using a granular Radix Slot, class-variance-authority, and the project's Tailwind utility helper.

No order fixtures, fabricated metrics, or disabled forms impersonate completed functionality. Placeholder pages state their status. Add feature-specific queries and components alongside real API use cases.
