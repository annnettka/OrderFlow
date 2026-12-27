# Architecture and reliability decisions

## Boundaries

Orders.Domain owns invariants and has no dependencies. Application references Domain only, owns FluentValidation and create/read use cases, and defines specific `IOrderWriter` / `IOrderReadStore` ports. Infrastructure implements SQL persistence, DTO projections, and outbox dispatch. Controllers adapt HTTP and remain thin. There is no generic repository or mediator layer.

Contracts is dependency-free and owns `OrderCreated` V1. Messaging references Contracts and provides the codec, durable topology, confirmed publication, and a process-owned connection. Notifications references Contracts and Messaging only; its independent EF Core store lives inside the existing worker project. Architecture tests enforce the reference graph.

## Order write and read behavior

The create handler validates input, creates the domain entity with an application-generated GUID and a UTC clock, then awaits the write port's commit. The implementation adds Order and OutboxMessage and uses one EF `SaveChangesAsync`, whose relational transaction commits both or neither. The API returns 201 only after commit and does not contact/wait for notification processing.

DTO amounts are decimal in .NET/SQL but serialized as strings. Inputs allow decimal strings or JSON numbers. The frontend preserves decimal strings through validation, submission, and BigInt-assisted formatting so large values do not silently lose cents.

Read queries use AsNoTracking, database-level DTO projection, COUNT plus a bounded OFFSET/FETCH page, and date/ID ordering. Covering creation-date and status/date indexes support the actual filters. Customer substring matching is case/accent insensitive and intentionally not represented as an indexed full-text feature. Concurrent inserts can shift offset pages and cause count/page differences because reads use separate statements.

## Outbox concurrency and interruption

A bounded SQL CTE UPDATE with UPDLOCK, READPAST, and READCOMMITTEDLOCK atomically claims due rows by assigning a random claim ID and lease expiry. There is no open SQL transaction during network publication. Before each publish, the dispatcher renews the lease only while still owning the row; another claimant fences out an expired previous owner. Processed/failure marks also require that claim ID.

Multiple dispatchers may run against the same SQL database. There is one sequential polling loop per host and bounded batches. Hosts need reasonably synchronized UTC clocks. A lease lasts at least 120 seconds, while a publisher call is limited to at most 30 seconds; default publication timeout is 10 seconds. An interrupted or slow process can lose ownership, and publication can duplicate. Cross-replica global ordering is not promised.

Rows are processed only after RabbitMQ publisher confirmation; mandatory unroutable/nacked publications fail. A crash after broker confirmation and before the SQL mark leads to a retry with the same EventId/MessageId. Cancellation leaves leases to expire so a later instance can recover them.

Observed publication failures increment AttemptCount and schedule exponential backoff. Defaults are 8 failures, 2-second base delay, 300-second cap, 20 rows per batch, and a 1000ms poll. Database polling failures back off up to 30 seconds. Exhausted rows remain unprocessed and durable, excluded from normal selection. Review LastError (a safe exception type code), fix the cause, then reset a specific unprocessed expired/unleased row's failure count and next-attempt time if replay is appropriate. No automatic operator replay or purge feature exists.

## Message ownership and topology

A process shares one long-lived connection with client automatic transport recovery. Topology recovery is disabled; consumer sessions explicitly redeclare topology and resubscribe after channel/connection interruption. Each publisher call owns its own confirmed channel, so no concurrent code shares channel publishing state. Consumer dispatch concurrency is one per channel, with configurable prefetch (default 10).

Publication awaits the client's confirmation task and fails on returned/unroutable messages, following the [RabbitMQ .NET publisher-confirm guidance](https://www.rabbitmq.com/tutorials/tutorial-seven-dotnet).

All exchanges are durable. Main, retry, and DLQ queues are durable quorum queues with reject-publish overflow and a default length limit of 100,000. Main/retry dead-letter paths use quorum at-least-once dead-lettering. Main transport poison redeliveries have a limit of 20 and a DLX fallback. These choices are exercised against the real configured RabbitMQ version, not an in-memory transport.

The default namespace is `orderflow`; retry delays are 5, 30, and 120 seconds. See README for exact exchange/queue/routing-key names. Retry topology is declared identically by publishers and consumers. Changing queue arguments for existing queue names is not an in-place migration: plan a new namespace/topology and move/drain data deliberately. This application never deletes or purges an existing queue automatically.

## Durable notification processing

The worker's own `OrderFlowNotifications` database contains simulated notification records keyed by EventId. This record is also the durable inbox marker; insertion and idempotency commit together. A duplicate with identical business data returns success without a second insert, including when two workers race on the primary key. A duplicate identity with conflicting data is a permanent failure.

Successful work is acknowledged only after database commit or verification of an existing identical record. A transient processing error is published, persistently and with confirmation, to the next retry queue, and the original is then ACKed. TTL expiration routes it back to the main event exchange. After all retries, the consumer confirms a DLQ handoff before ACKing. Malformed/unsupported contracts bypass retry and go directly to the DLQ.

If a retry/DLQ handoff or ACK fails, the original remains unacknowledged and the consumer session closes. Session cancellation stops pending callback work, and reopening occurs after a configurable recovery delay (default 5 seconds). A confirm/ACK interruption can duplicate a retry or DLQ message. Idempotency protects the notification table; DLQ copies themselves are not deduplicated.

The V1 envelope requires EventType `orders.order-created.v1`, integer event-version 1, a GUID MessageId equal to EventId, and a GUID/32-hex trace correlation ID. Payloads are limited to 64 KiB and validated for IDs, UTC event time, positive decimal(18,2) amount, and uppercase three-letter currency shape. Events exclude customer names. Payloads, passwords, and arbitrary exception messages are not included in consumer/dispatcher failure logs.

## Configuration

- `RabbitMq:*`: validated host, port, virtual host, username, password, and connection timeout.
- `Messaging:*`: Namespace, PrefetchCount, PublishTimeoutSeconds (1..30), RecoveryDelaySeconds, MaxQueueLength, and RetryDelaysSeconds (one to five delays of 1..3600 seconds). Configure the same namespace/retry topology in API and worker. Defaults are supplied when the retry array is absent; configured arrays replace defaults.
- `Outbox:*`: Enabled, BatchSize (1..100), PollIntervalMilliseconds, MaxAttempts (1..20), BaseRetrySeconds, MaxRetrySeconds, and LeaseSeconds (120..3600).
- `Notifications:*`: HealthIntervalSeconds (default 5) and ReadinessFilePath (default the system temp directory's orderflow-notifications.ready file).
- `ConnectionStrings:Orders` and `ConnectionStrings:Notifications`: separate databases on the existing SQL Server. Local Compose reuses private environment credentials; separate least-privilege identities are required for a deployed environment.

No process loads `.env` itself. Compose injects environment configuration; host development uses .NET user secrets or process environment variables. Frontend VITE values are public build-time configuration.

## Readiness, migrations, and limitations

Orders readiness checks SQL connectivity, pending Orders migrations, and the RabbitMQ connection. It does not assert that every outbox row has published or that the worker is online. Liveness ignores external dependencies. The worker readiness heartbeat requires its own database/schema plus an active consumer connection; the Docker check additionally rejects a stale heartbeat. Frontend health checks nginx serving availability; the dashboard separately reports API dependencies.

Migrations are explicit and independent: existing InitialCreate, AddTransactionalOutboxAndQueryIndexes for Orders, and InitialNotifications for the worker. API and worker startup do not modify schema. The normal Compose stack remains five services; two tools-profile one-shot services apply migrations. Existing databases and persistent volumes are preserved.

This MVP records simulated notifications, not delivery to a person. There is no status transition API, request idempotency key, retention/replay UI, authentication, public deployment, or high-availability setup. At-least-once behavior depends on resolving persistent failures and replaying retained exhausted rows when necessary. It is not an exactly-once processing guarantee.
