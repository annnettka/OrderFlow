# OrderFlow

A functional, event-driven order processing MVP built with .NET 10, SQL Server, RabbitMQ, and React 19. Create, find, organize, and export customer orders while an independent worker records simulated notifications asynchronously.

**Local portfolio demonstration.** Notifications are durable simulation records; no email or SMS is sent. Do not expose this application publicly without authentication, authorization, TLS, managed secrets, and deployment security. Commit `16926e6` passed [GitHub Actions CI](https://github.com/annnettka/OrderFlow/actions/runs/52040242163). That historical run does not verify subsequent changes or this frontend redesign.

## Implemented features

- Create orders with normalized customer names/currencies, exact decimal amounts, UTC timestamps, and Pending status.
- Query the entire order collection by customer name, status, currency, and inclusive UTC date range, with stable creation-date sorting and numbered pagination.
- Commit each new order and its versioned `OrderCreated` event atomically in SQL Server.
- Dispatch leased outbox batches with persistent RabbitMQ messages, publisher confirmations, bounded exponential backoff, and crash recovery.
- Consume events independently with manual acknowledgements, delayed retry queues, a DLQ, and durable idempotency.
- Use a dark enterprise workspace with real order-count widgets, interactive status distribution, recent orders, system availability, accessible forms, and success notifications.
- Choose Dark (default), Light, or System appearance, with persisted preferences and reduced-motion theme transitions.
- Configure columns, table density, and page size; group or select the current page, copy selected IDs, and export selected orders safely to CSV.
- Save, apply, rename, delete, and favorite personal filter/sort views locally in the browser, alongside predefined status views.
- Switch instantly between English, Ukrainian, German, Polish, Spanish, and French, with exact locale-aware money formatting and reduced-motion support.
- Run the five normal Compose services with explicit migrations, persistent infrastructure volumes, and health checks.

There are no update/delete endpoints, automatic status transitions, real notification delivery, payments, or authentication. See [architecture decisions](docs/architecture.md) and [verified local results](docs/verification.md).

The MVP baseline at `16926e6` passed **47 backend tests** (23 unit, 24 integration; 0 failed, 0 skipped) and **25 frontend tests**, with three application images built and five healthy Compose services. The current workspace passed **114 frontend tests** and **49 backend tests** (23 unit, 26 integration with real Testcontainers), with **0 failed and 0 skipped**. Separate historical and current local results are recorded in [verification.md](docs/verification.md).

## Screenshots

Captured after visual review of the production frontend at http://localhost:13000, using its actual backend and existing orders. Desktop images are 1440x1000; mobile images use the browser's native 375x812 phone capture. The layout matrix separately covers 320–1920px in both themes and all six languages. Creation screenshots show an unsubmitted draft; details show the previously persisted `Swiss redesign verification` order. This workspace revision made no business writes.

![Desktop operational dashboard](docs/screenshots/desktop-dashboard.jpg)

| Page | Dark desktop | Light desktop | Dark mobile | Light mobile |
| --- | --- | --- | --- | --- |
| Dashboard | [View](docs/screenshots/desktop-dashboard.jpg) | [View](docs/screenshots/light-desktop-dashboard.jpg) | [View](docs/screenshots/mobile-dashboard.jpg) | [View](docs/screenshots/light-mobile-dashboard.jpg) |
| Orders | [View](docs/screenshots/desktop-orders.jpg) | [View](docs/screenshots/light-desktop-orders.jpg) | [View](docs/screenshots/mobile-orders.jpg) | [View](docs/screenshots/light-mobile-orders.jpg) |
| Create Order | [View](docs/screenshots/desktop-create-order.jpg) | [View](docs/screenshots/light-desktop-create-order.jpg) | [View](docs/screenshots/mobile-create-order.jpg) | [View](docs/screenshots/light-mobile-create-order.jpg) |
| Order Details | [View](docs/screenshots/desktop-order-details.jpg) | [View](docs/screenshots/light-desktop-order-details.jpg) | [View](docs/screenshots/mobile-order-details.jpg) | [View](docs/screenshots/light-mobile-order-details.jpg) |

[Advanced workspace](docs/screenshots/advanced-workspace.jpg) · [Light workspace](docs/screenshots/light-advanced-workspace.jpg) · [Filter drawer](docs/screenshots/filters-drawer.jpg) · [Saved views](docs/screenshots/saved-views.jpg) · [View manager](docs/screenshots/view-manager.jpg) · [Theme selector](docs/screenshots/theme-selector.jpg) · [Language selector](docs/screenshots/language-selector.jpg)

## Technology stack

.NET 10 / C#, ASP.NET Core Web API and Worker Service, EF Core, SQL Server 2022, RabbitMQ Client 7, FluentValidation, OpenAPI/Swagger; React 19, strict TypeScript, Vite, React Router, TanStack Query, Tailwind CSS 4, source-owned shadcn/ui with Radix primitives, Motion for React, i18next/react-i18next, locally bundled Inter Variable; xUnit, WebApplicationFactory, Testcontainers, Vitest, React Testing Library; Docker Compose and GitHub Actions.

NuGet versions are centralized in `Directory.Packages.props`; NuGet/npm lockfiles are preserved. The explicit PKCS transitive pin avoids an affected SQL Client dependency ([Microsoft advisory](https://github.com/advisories/GHSA-846f-f764-76mx)).

## Interface and languages

Dark is the default: charcoal surfaces, amber actions, readable typography, and restrained 8–12px corners. Light has its own neutral surfaces and darker accent/text palette. The accessible appearance menu also offers System, which follows OS changes while selected. Preferences persist when browser storage is available; storage failures are announced. Semantic tokens style every page, menu, dialog, and notification.

The dashboard reports total, Pending, Processing, Completed, and Cancelled counts from real API queries. Cards and status-distribution links open the matching order collection. Recent orders and SQL Server/RabbitMQ readiness use live responses. No revenue, historical trends, or combined-currency financial totals are invented. An incomplete set of status counts does not produce a misleading chart.

Orders combine URL-backed global search/status/currency/date filters, sorting, removable chips, reset, numbered pages, and configurable page size. The frontend starts at 10 rows; the API's existing default remains 20. Column visibility, Comfortable (56px) / Compact (44px) density, and optional status/currency grouping persist separately. Group counts and selections apply **only to the current page**, as the UI states. Selection clears when query/page scope changes. Customer links and row actions open real order details. Mobile retains a semantic table with a labeled horizontal scroller; recent-order dashboard rows reflow into cards.

Personal views store filters, sorting, and page size in this browser only, returning to page 1 when applied. Save up to 25 named views, rename/delete them, mark favorites, or return to the default/status presets. There are no shared or server-synchronized views. Theme, language, table settings, and views use the local keys `orderflow.theme`, `orderflow.language`, `orderflow.table.v1`, and `orderflow.views.v1`.

Copy exports the selected full order IDs. CSV exports only selected page rows, with localized headings, quoted cells, a UTF-8 BOM, escaped quotes/newlines, and spreadsheet formula-prefix neutralization. Amounts remain exact decimal strings, statuses retain API enum values, and timestamps retain ISO UTC values. The currency column remains separate in CSV, irrespective of table visibility. Clipboard failures produce an accessible error; a bounded Clipboard API attempt has a selection-copy fallback.

Desktop navigation can collapse; mobile navigation and filter/view dialogs manage focus. Form validation focuses the first invalid field, announces an error summary, and preserves field descriptions. Leaving a pending form allows its submission to finish, while an inactive initiating form cannot redirect the user later. Cache invalidation still completes.

Supported languages: **English (en), Українська (uk), Deutsch (de), Polski (pl), Español (es), Français (fr)**. English is the default and fallback. The language menu changes labels, validation, statuses, notifications, dates, numbers, and currency presentation without reloading or resetting form values, filters, or routes. Preferences are saved locally when storage is available, and the document language updates immediately. Translation resources live in `frontend/src/locales/`.

Monetary strings retain every digit using BigInt-assisted Intl formatting; monetary values are never converted through JavaScript floating point. Inputs continue to use a dot as the decimal separator, with localized guidance. Timestamps remain UTC. Motion uses subtle 140–260ms transitions and respects `prefers-reduced-motion`; data refetches do not replay whole-page entrances. The Inter font is self-hosted from the Fontsource package under the [SIL Open Font License](frontend/public/fonts/OFL.txt), with a system fallback. No external font service is required.

See [frontend design documentation](docs/frontend-design.md) for tokens, architecture, verification, and known limits.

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

Optional, backward-compatible parameters: `currency` (three ASCII letters, case-insensitive input), `createdFrom`, and `createdTo` (valid `YYYY-MM-DD` UTC calendar dates). Both dates are inclusive; either bound may be omitted. Reversed ranges, malformed dates, and invalid currency shapes return 400 ProblemDetails. All predicates run in SQL **before counting and pagination**, including combined filters. Currency shape validation does not imply ISO catalog membership. These additions require no migrations or new endpoints.

```sh
curl -i http://localhost:8080/api/orders -H "Content-Type: application/json" -d '{"customerName":"Example Customer","totalAmount":"125.50","currency":"USD"}'
curl "http://localhost:8080/api/orders?page=1&pageSize=10&status=Pending&search=Example&sort=newest"
curl "http://localhost:8080/api/orders?currency=EUR&createdFrom=2026-12-01&createdTo=2026-12-31&pageSize=10"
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
  lib/                                HTTP client, queries, validation, formatting, localization, motion
  locales/                            Structured en/uk/de/pl/es/fr translation catalogs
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

Tests cover domain/application validation, HTTP contracts and exact decimals, pagination/search/filter/sort, SQL constraints and rollback, outbox leases/confirmation/failure recovery, duplicates and worker restart, delayed retries, DLQ/malformed events, UI loading/errors, form submission/server validation, query cache invalidation, and exact money display. Release-polishing regressions cover leaving a pending submission without a late redirect, invalid-field focus/announcements, repeated toast events/timeouts, malformed readiness, and invalid UTC timestamps. Six-language localization, keyboard/reduced-motion behavior, and real/empty/incomplete dashboard data remain covered. Workspace regressions add theme persistence/System changes, global currency/date query construction and validation, saved-view CRUD/favorites/storage failures, page-scoped selection, grouping/columns/density, copying, and safe exact CSV export. New real-SQL API cases verify inclusive midnight boundaries, combined currency/date filters before pagination, and 400 validation responses.

GitHub Actions performs locked restore, Release build, all backend container tests, frontend checks, and a separate Compose image build/migration/runtime smoke test. It does not deploy. [Run 52040242163](https://github.com/annnettka/OrderFlow/actions/runs/52040242163) passed all three jobs for commit `16926e6`. Separate local verification is recorded in [docs/verification.md](docs/verification.md); no hosted CI result is claimed for this uncommitted workspace revision.

## Known limits and next increments

- Local-only security configuration: SQL Server Developer edition, shared local administrative credentials, trusted local SQL certificate, and HTTP. Use separate limited service principals and secure deployment configuration before any public hosting.
- Notifications are simulated records only. Order statuses remain Pending after creation; no lifecycle transitions, updates, deletion, or real email/SMS are implemented.
- Personal views and UI preferences belong to one browser; clearing its storage removes them. No accounts, shared views, or server synchronization exist. Selection, CSV export, and grouping cover the current page; global filters and dashboard counts query the full collection.
- At-least-once messages can duplicate. HTTP POST request idempotency, automated outbox/DLQ recovery, record retention, and end-to-end delivery monitoring are future work.
- Read queries use projections and indexes; arbitrary substring search still scans candidate names. Offset pages can shift as new orders arrive and count/items are separate read statements. Keyset pagination/full-text search are future scale improvements.
- One SQL Server and one RabbitMQ node are provided; this is not a high-availability deployment or a load-tested capacity claim. Each publish uses a dedicated confirmed channel for simple ownership rather than maximum throughput.
- Load testing, representative SQL execution-plan/index optimization, and operational replay tooling remain future improvements.

Suggested next work: authenticated access, status transitions/concurrency, request idempotency, operational replay/retention, telemetry, deployment hardening, and real notification integration as an explicit separate feature.
