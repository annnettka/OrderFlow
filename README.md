# OrderFlow

A functional, event-driven order processing MVP built with .NET 10, SQL Server, RabbitMQ, and React 19. Create and browse customer orders while an independent worker records simulated notifications asynchronously.

**Local portfolio demonstration.** Notifications are durable simulation records; no email or SMS is sent. Do not expose this application publicly without authentication, authorization, TLS, managed secrets, and deployment security. Commit `16926e6` passed [GitHub Actions CI](https://github.com/annnettka/OrderFlow/actions/runs/52040242163). That historical run does not verify the subsequent release-polishing patch.

## Implemented features

- Create orders with normalized customer names/currencies, exact decimal amounts, UTC timestamps, and Pending status.
- Browse and view orders with pagination, customer-name search, status filtering, and deterministic creation-date sorting.
- Commit each new order and its versioned `OrderCreated` event atomically in SQL Server.
- Dispatch leased outbox batches with persistent RabbitMQ messages, publisher confirmations, bounded exponential backoff, and crash recovery.
- Consume events independently with manual acknowledgements, delayed retry queues, a DLQ, and durable idempotency.
- Manage orders through a responsive workspace with a real-data dashboard, table controls, validated creation form, detail pages, accessible states, and success toasts.
- Run the five normal Compose services with explicit migrations, persistent infrastructure volumes, and health checks.

There are no update/delete endpoints, automatic status transitions, real notification delivery, payments, or authentication. See [architecture decisions](docs/architecture.md) and [verified local results](docs/verification.md).

The MVP baseline at `16926e6` passed **47 backend tests** (23 unit, 24 integration; 0 failed, 0 skipped) and **25 frontend tests**, with three application images built and five healthy Compose services. The API-to-outbox-to-worker flow and browser order creation were verified locally. Separate results for the release-polishing patch are recorded in [verification.md](docs/verification.md).

## Screenshots

Captured from the actual running application using explicitly labeled verification orders.

![Orders workspace](docs/screenshots/orders.jpg)

[Dashboard](docs/screenshots/dashboard.jpg) · [Create Order](docs/screenshots/create-order.jpg) · [Order Details](docs/screenshots/order-details.jpg) · [Mobile form](docs/screenshots/mobile-create-order.jpg)

## Technology stack

.NET 10 / C#, ASP.NET Core Web API and Worker Service, EF Core, SQL Server 2022, RabbitMQ Client 7, FluentValidation, OpenAPI/Swagger; React 19, strict TypeScript, Vite, React Router, TanStack Query, Tailwind CSS 4, source-owned shadcn/ui components; xUnit, WebApplicationFactory, Testcontainers, Vitest, React Testing Library; Docker Compose and GitHub Actions.

NuGet versions are centralized in `Directory.Packages.props`; NuGet/npm lockfiles are preserved. The explicit PKCS transitive pin avoids an affected SQL Client dependency ([Microsoft advisory](https://github.com/advisories/GHSA-846f-f764-76mx)).

## Architecture

```mermaid
flowchart LR
    Browser[React workspace] --> API[Orders API]
    API --> Orders[(OrderFlow database\nOrders + OutboxMessages)]
    Dispatcher[Outbox hosted service] --> Orders
    Dispatcher -->|Persistent publish + confirmation| Broker[RabbitMQ]
    Broker -->|Manual acknowledgement| Worker[Notifications Worker]
    Worker --> Notifications[(OrderFlowNotifications database\nSimulated notification / inbox records)]
```

Orders.Domain is dependency-free. Application owns validation and use cases and references only Domain as a project dependency. Infrastructure implements narrow write/read ports, persistence, and the outbox. API composes these layers. Notifications owns its database and references only Contracts and Messaging, never the Orders layers. Messaging references Contracts and provides the shared wire codec, topology, confirmed publisher, and connection management.

```mermaid
sequenceDiagram
    actor User
    participant UI as React
    participant API as Orders API
    participant SQL as Orders database
    participant Outbox as Outbox dispatcher
    participant MQ as RabbitMQ
    participant Worker as Notifications Worker
    participant NDB as Notifications database
    User->>UI: Submit order
    UI->>API: POST /api/orders
    API->>API: Validate and create domain entity
    API->>SQL: Save order + outbox event in one transaction
    SQL-->>API: Commit
    API-->>UI: 201 Created + Location + order
    UI-->>User: Show details and success toast
    Outbox->>SQL: Atomically claim a bounded batch
    Outbox->>MQ: Publish persistent OrderCreated V1
    MQ-->>Outbox: Publisher confirmation
    Outbox->>SQL: Mark event processed
    MQ->>Worker: Deliver event
    Worker->>NDB: Insert simulated record keyed by EventId
    NDB-->>Worker: Commit / existing identical record
    Worker->>MQ: ACK
```

This is **at-least-once**, with idempotent database effects. A crash between publish/confirmation and the SQL mark, or between a retry handoff and ACK, can produce duplicate delivery. Exhausted outbox rows remain durable for operator recovery; delivery is not guaranteed without resolving persistent failures.

## RabbitMQ topology and failure flow

All exchanges are durable. Queues are durable quorum queues with a default limit of 100,000 messages and reject-publish overflow.

| Object | Default name / behavior |
| --- | --- |
| Events exchange | `orderflow.events` (topic) |
| Order-created routing key | `orders.order-created.v1` |
| Notification queue | `orderflow.notifications.order-created.v1` |
| Retry exchange | `orderflow.notifications.retry` (direct) |
| Retry queues | `orderflow.notifications.retry.1`, `.2`, `.3`; TTLs 5s, 30s, 120s |
| Retry routing keys | `orders.order-created.v1.retry.1`, `.2`, `.3` |
| Dead-letter exchange | `orderflow.notifications.dead-letter` (direct) |
| Dead-letter queue | `orderflow.notifications.dead-letter.v1` |

```mermaid
flowchart LR
    Main[Notification queue] --> Process[Validate and process]
    Process -->|SQL commit or identical duplicate| Ack[ACK]
    Process -->|Transient failure, retries remain| Retry[Confirmed publish to delayed retry queue]
    Retry -->|ACK original, TTL, quorum at-least-once dead-lettering| Main
    Process -->|Malformed, unsupported, conflicting, or exhausted| DLQ[Confirmed publish to DLQ, then ACK original]
```

A default delivery has one initial attempt and up to three delayed retries. Poison/unacknowledged transport redeliveries additionally have a quorum delivery limit of 20. Failed retry/DLQ publication leaves the original unacknowledged; the consumer session closes and reconnects with a delay. No immediate requeue loop is used.

Messages carry a GUID MessageId equal to EventId, a correlation identifier (32-hex trace ID or GUID), JSON content type, event type, and integer `event-version=1`. Retry/DLQ handoffs preserve identity, payload, and diagnostic headers. Customer names are excluded from the event. Malformed or unsupported events go directly to the DLQ. The Notifications primary key is EventId; concurrent/repeated identical events create one record, and conflicting payloads for an existing EventId are dead-lettered.

## API

| Method | Endpoint | Result |
| --- | --- | --- |
| POST | `/api/orders` | 201, Location header, X-Correlation-ID, created order |
| GET | `/api/orders` | Paginated order collection and metadata |
| GET | `/api/orders/{id}` | Order or 404 ProblemDetails |
| GET | `/api` | Service metadata |
| GET | `/health/live` | Host liveness without external dependency checks |
| GET | `/health/ready` | SQL connectivity/schema and RabbitMQ connectivity |

Collection parameters: `page` (1..1,000,000; default 1), `pageSize` (1..100; default 20), `status` (Pending/Processing/Completed/Cancelled), `search` (up to 200 characters), `sort` (newest/oldest; default newest). Sorting uses CreatedAtUtc and then Id ascending as a stable tie breaker. Search is a case/accent-insensitive customer-name substring match.

```sh
curl -i http://localhost:8080/api/orders -H "Content-Type: application/json" -d '{"customerName":"Example Customer","totalAmount":"125.50","currency":"USD"}'
curl "http://localhost:8080/api/orders?page=1&pageSize=10&status=Pending&search=Example&sort=newest"
curl "http://localhost:8080/api/orders/<order-id>"
```

Example order response (IDs/timestamps are illustrative):

```json
{
  "id": "a941ec43-9077-490f-a59d-4b5963785cae",
  "customerName": "Example Customer",
  "totalAmount": "125.50",
  "currency": "USD",
  "status": "Pending",
  "createdAtUtc": "2026-12-26T12:00:00Z",
  "updatedAtUtc": null
}
```

Amounts are returned as decimal strings and accepted as strings or JSON numbers. The UI submits strings and formats them without converting through a floating-point number. Amounts must be positive, fit decimal(18,2), and have at most two decimal places. Currency validation checks three-letter code shape, not ISO catalog membership.

Collection responses contain `items`, `page`, `pageSize`, `totalCount`, `totalPages`, `hasPreviousPage`, and `hasNextPage`. Invalid inputs return 400 `application/problem+json` with field errors. Missing orders return 404. Unexpected failures return sanitized ProblemDetails and a trace identifier.

## Databases and outbox operation

The existing SQL Server instance hosts independent `OrderFlow` and `OrderFlowNotifications` databases:

- `Orders`: GUID key, customer name, decimal(18,2) amount, currency, status, UTC timestamps, constraints, and covering indexes for `(CreatedAtUtc DESC, Id)` and `(Status, CreatedAtUtc DESC, Id)`.
- `OutboxMessages`: EventId key, event type/version, JSON payload, correlation ID, creation/processing timestamps, failure count, next attempt, safe error code, and lease ID/expiry. A filtered pending index supports dispatch.
- `Notifications`: EventId primary key, OrderId, amount/currency, correlation ID, event/record timestamps, `DeliveryMode=Simulated`, and `Result=Recorded`. The worker does not query Orders tables.

Outbox defaults: 20 messages per batch, a 1-second poll, 120-second leases, up to 8 observed publication failures, and exponential backoff from 2 seconds capped at 300 seconds. A short atomic SQL UPDATE claims rows with lock hints; each message's lease is checked/renewed before publication. Broker calls run outside SQL transactions. Completed marks and failure updates are fenced by the claim ID. Multiple API dispatchers can share the store; expired leases can cause duplicates, which the worker handles durably. No global publication ordering or exactly-once claim is made.

Configurable `Outbox:*`, `Messaging:*`, and `Notifications:*` settings are described in [architecture and operational limits](docs/architecture.md). Retry-exhausted outbox rows and DLQ entries need operator review; no automatic replay UI or retention job is implemented.

## Repository structure

```text
OrderFlow.slnx / Directory.Build.props / Directory.Packages.props / global.json
src/
  OrderFlow.Orders.Domain/             Entities, enums, invariants
  OrderFlow.Orders.Application/        Create use case, queries, DTOs, validation, ports
  OrderFlow.Orders.Infrastructure/     SQL persistence, outbox dispatcher, Orders migrations
  OrderFlow.Orders.Api/                Controllers, ProblemDetails, CORS, health, OpenAPI
  OrderFlow.Notifications.Worker/      Consumer, own persistence, processing, migrations
  OrderFlow.Contracts/                 Versioned OrderCreated contract
  OrderFlow.Messaging/                 Codec, connection, topology, confirmed publisher
frontend/src/
  components/                         Layout, table, states, source-owned UI components
  pages/                              Dashboard, orders, creation, details
  lib/                                HTTP contracts/client, query keys, validation, exact money formatting
  test/                               Test setup; test fixtures stay out of application code
tests/OrderFlow.UnitTests/             Domain, application, contracts, architecture
tests/OrderFlow.IntegrationTests/      HTTP + real SQL Server/RabbitMQ reliability tests
docs/                                Architecture, verification, runtime screenshots
.github/workflows/ci.yml              Build/test/Compose checks; no deployment
docker-compose.yml / .env.example
```

## Local setup and Docker Compose

Prerequisites: a stable .NET 10 SDK (`global.json` allows .NET 10 feature bands), Node 24.13+ within Node 24 and npm 11, and Docker Desktop/Engine with Linux containers and Compose v2. SQL Server's Linux container targets x86-64; allocate enough Docker memory for SQL Server and test containers.

For a fresh checkout, copy `.env.example` to `.env` and provide strong, separate local SQL/RabbitMQ passwords. For an existing checkout, **preserve the existing `.env`**. It is ignored by Git and must not be committed. Never place secrets in `VITE_*` variables.

```sh
docker compose --profile tools config --quiet
docker compose build
docker compose up -d --wait sqlserver rabbitmq
docker compose --profile tools run --rm orders-migrations
docker compose --profile tools run --rm notifications-migrations
docker compose up -d --wait --wait-timeout 180
```

The two tools-profile services are explicit one-shot migration commands. Normal API/worker startup never migrates a database. Updating the existing installation applies the new outbox/index migration and creates the independent Notifications database without deleting existing orders or volumes.

| Service | Default address / scope |
| --- | --- |
| Frontend | http://localhost:3000 |
| API | http://localhost:8080/api |
| Readiness | http://localhost:8080/health/ready |
| RabbitMQ AMQP | `rabbitmq:5672` on the internal backend network |
| RabbitMQ management | `http://rabbitmq:15672` on the internal backend network; private credentials |
| SQL Server | `sqlserver,1433` on the internal backend network |

For Windows host port conflicts, optionally set these values in the ignored `.env`; defaults stay 8080 and 3000:

```dotenv
API_PORT=18080
FRONTEND_PORT=13000
```

Then use http://localhost:18080/api and http://localhost:13000. Internal container ports and service-to-service addresses stay unchanged. Apply port edits with `docker compose up -d --wait --wait-timeout 180`.

API/frontend published ports bind to loopback. SQL Server and RabbitMQ use the `internal: true` backend network. In the verified Docker Desktop/Engine 28.3.3 runtime, they have **no actual host bindings**, despite the loopback port declarations in Compose. Do not assume `localhost:1433`, `localhost:5672`, or `localhost:15672` reaches these containers. Check actual bindings with `docker compose ps` / `docker port`, rather than inferring reachability from Compose declarations. Container clients use `sqlserver:1433` and `rabbitmq:5672`; use `docker compose exec` for local infrastructure inspection. No extra ports or networks are exposed by the release patch.

SQL/RabbitMQ data lives in persistent named volumes. Stop with `docker compose down` to preserve them. Changing `.env` passwords does not rotate credentials already initialized in persistent infrastructure. No volume deletion is part of setup or upgrade.

The worker's Docker health check uses `Notifications__ReadinessFilePath` when supplied as a container environment variable; otherwise it uses the system temporary directory (`/tmp/orderflow-notifications.ready` by default). Use the environment variable for container path overrides so the worker and health command share the setting.

Swagger (`/swagger`) and OpenAPI (`/openapi/v1.json`) are Development-only. Set `ASPNETCORE_ENVIRONMENT=Development` locally and recreate the API to enable them. The frontend's same-origin nginx proxy preserves the public host/port for API Location headers and supports nested React routes.

## Host development and migrations

Host .NET development requires SQL Server and RabbitMQ endpoints reachable from the host. The default Compose backend is internal-only in the verified runtime; it does not provide those localhost endpoints. Use existing host-accessible development infrastructure or an explicitly chosen local networking override. The standard Compose workflow above runs both applications on the backend network without needing host access to SQL/RabbitMQ.

For host development, run `dotnet restore OrderFlow.slnx --locked-mode` and `dotnet tool restore`. Configure API/worker endpoints and credentials through private .NET user secrets or process environment variables. .NET does not read `.env` automatically.

Required host keys:

- API: `ConnectionStrings:Orders`, `RabbitMq:UserName`, `RabbitMq:Password`.
- Worker: `ConnectionStrings:Notifications`, `RabbitMq:UserName`, `RabbitMq:Password`.
- Override RabbitMq host/port/vhost if different from localhost:5672 and `/`.

For example, `dotnet user-secrets set "RabbitMq:UserName" "<local-user>" --project src/OrderFlow.Orders.Api`; configure the remaining keys for each owning project using your private values. Orders uses `Database=OrderFlow`; Notifications uses `Database=OrderFlowNotifications` on the same server. Development user secrets for the worker require `DOTNET_ENVIRONMENT=Development`.

Connection-string examples for a separately host-accessible SQL Server (not a claim that the default Compose database is available on localhost; replace placeholders privately and use your actual host/port):

```sh
dotnet user-secrets set "ConnectionStrings:Orders" "Server=localhost,1433;Database=OrderFlow;User Id=sa;Password=<local-sql-password>;Encrypt=true;TrustServerCertificate=true" --project src/OrderFlow.Orders.Api
dotnet user-secrets set "ConnectionStrings:Notifications" "Server=localhost,1433;Database=OrderFlowNotifications;User Id=sa;Password=<local-sql-password>;Encrypt=true;TrustServerCertificate=true" --project src/OrderFlow.Notifications.Worker
```

For EF tooling, set private process variables `ConnectionStrings__Orders` and `ConnectionStrings__Notifications` to the respective connection strings, then:

```sh
dotnet ef database update --project src/OrderFlow.Orders.Infrastructure --startup-project src/OrderFlow.Orders.Api
dotnet ef database update --project src/OrderFlow.Notifications.Worker --startup-project src/OrderFlow.Notifications.Worker
```

Host migration-only alternatives are `dotnet run --project src/OrderFlow.Orders.Api -- --migrate` and `dotnet run --project src/OrderFlow.Notifications.Worker -- --migrate` with runtime configuration set.

```sh
dotnet run --project src/OrderFlow.Orders.Api --launch-profile http
# Separate terminal, with DOTNET_ENVIRONMENT=Development when using user secrets:
dotnet run --project src/OrderFlow.Notifications.Worker
# Another terminal:
cd frontend
npm ci
npm run dev
```

Host defaults are API http://localhost:8080 and Vite http://localhost:5173. Copy `frontend/.env.example` to `frontend/.env.local` only if needed. `API_PROXY_TARGET` controls Vite's proxy, e.g. http://localhost:18080 when targeting the Compose API. `VITE_API_BASE_URL` sets a public build-time direct API origin; empty uses the Vite/nginx proxy. Direct cross-origin calls need a matching API `Cors:AllowedOrigins` entry; Development allows http://localhost:5173 by default.

When the model changes, create a migration in its owning project with `--output-dir Persistence/Migrations`. Check both contexts with `dotnet ef migrations has-pending-model-changes` and generate reviewable SQL with `dotnet ef migrations script --idempotent`. Use the project/startup-project paths above; review migrations before applying them to shared data.

## Testing and CI

```powershell
dotnet restore OrderFlow.slnx --locked-mode
dotnet build OrderFlow.slnx -c Release --no-restore
$env:ORDERFLOW_RUN_CONTAINER_TESTS = '1'
dotnet test OrderFlow.slnx -c Release --no-build
```

In Bash, use `ORDERFLOW_RUN_CONTAINER_TESTS=1 dotnet test OrderFlow.slnx -c Release --no-build`. Container tests create disposable SQL Server/RabbitMQ resources independently of the Compose databases. Without the opt-in variable, infrastructure tests are explicitly skipped. No EF InMemory database is used to validate persistence or transactions.

```sh
cd frontend
npm ci
npm run lint
npm run format:check
npm test
npm run build
```

Tests cover domain/application validation, HTTP contracts and exact decimals, pagination/search/filter/sort, SQL constraints and rollback, outbox leases/confirmation/failure recovery, duplicates and worker restart, delayed retries, DLQ/malformed events, UI loading/errors, form submission/server validation, query cache invalidation, and exact money display. Release-polishing regressions also cover leaving a pending submission without a late redirect, invalid-field focus and error announcements, repeated toast announcements/timeouts, malformed readiness values, and invalid UTC timestamps.

GitHub Actions performs locked restore, Release build, all backend container tests, frontend checks, and a separate Compose image build/migration/runtime smoke test. It does not deploy. [Run 52040242163](https://github.com/annnettka/OrderFlow/actions/runs/52040242163) passed all three jobs for commit `16926e6`. The release-polishing patch has separate local verification in [docs/verification.md](docs/verification.md); no hosted CI result is claimed for the uncommitted patch.

## Known limits and next increments

- Local-only security configuration: SQL Server Developer edition, shared local administrative credentials, trusted local SQL certificate, and HTTP. Use separate limited service principals and secure deployment configuration before any public hosting.
- Notifications are simulated records only. Order statuses remain Pending after creation; no lifecycle transitions, updates, deletion, or real email/SMS are implemented.
- At-least-once messages can duplicate. HTTP POST request idempotency, automated outbox/DLQ recovery, record retention, and end-to-end delivery monitoring are future work.
- Read queries use projections and indexes; arbitrary substring search still scans candidate names. Offset pages can shift as new orders arrive and count/items are separate read statements. Keyset pagination/full-text search are future scale improvements.
- One SQL Server and one RabbitMQ node are provided; this is not a high-availability deployment or a load-tested capacity claim. Each publish uses a dedicated confirmed channel for simple ownership rather than maximum throughput.
- Load testing, representative SQL execution-plan/index optimization, and operational replay tooling remain future improvements.

Suggested next work: authenticated access, status transitions/concurrency, request idempotency, operational replay/retention, telemetry, deployment hardening, and real notification integration as an explicit separate feature.
