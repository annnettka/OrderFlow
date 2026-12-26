# OrderFlow

OrderFlow is a portfolio platform for distributed, event-driven order processing built with .NET 10, SQL Server, RabbitMQ, and React 19. This repository currently provides the engineering foundation for the Orders API and an independent Notifications worker.

## Development status

**Foundation stage.** There are no order CRUD endpoints, background consumers, notification delivery, seeded orders, or simulated business metrics.

| Implemented | Planned |
| --- | --- |
| Clean Architecture project boundaries and architecture test | Create, list, and view order use cases |
| Initial Order entity, input DTO, and FluentValidation rules | Order lifecycle transitions and concurrency handling |
| SQL Server mapping and initial EF Core migration | Transactional outbox and reliable event publishing |
| Shared `OrderCreated` V1 contract and reusable RabbitMQ connection | Consumer topology, bounded retries, DLQs, and idempotency |
| ProblemDetails, JSON logs, configurable CORS, and dependency readiness | Authentication, authorization, and production observability |
| React routing, Query integration, and shadcn/ui Button | Order forms and data views |
| Backend/frontend tests, Docker infrastructure, and CI | Deployment automation |

The only application metadata endpoint is `GET /api`. The dashboard calls the real readiness endpoint; the Orders, Create Order, and Order Details pages explicitly identify themselves as placeholders.

Local infrastructure verification passed: all **5 Compose services are healthy**, all **3 application Docker images built successfully**, and the initial EF Core migration was applied to SQL Server. Swagger and `GET /api` work, API readiness confirms SQL Server and RabbitMQ are healthy, and the React frontend successfully communicates with the API. All **20 backend tests passed**, including the real Testcontainers infrastructure integration test, with **0 failed and 0 skipped**. See [local verification results](docs/verification.md). GitHub Actions is configured; its run status has not been verified.

## Technology stack

- Backend: .NET 10 / C#, ASP.NET Core Web API and Worker Service, EF Core, SQL Server 2022, RabbitMQ Client 7, FluentValidation, built-in OpenAPI, and Swagger UI.
- Frontend: React 19, strict TypeScript, Vite, React Router, TanStack Query, Tailwind CSS 4, locally owned shadcn/ui components, ESLint, and Prettier.
- Testing: xUnit, `WebApplicationFactory`, SQL Server/RabbitMQ Testcontainers, Vitest, and React Testing Library.
- Infrastructure: multi-stage Docker images, Docker Compose, and GitHub Actions without deployment.

NuGet versions are centralized in `Directory.Packages.props`. NuGet and npm lockfiles are committed; CI restores them in locked mode / with `npm ci`. The PKCS transitive security pin is intentional: SQL Client otherwise resolves an affected lower version ([Microsoft advisory](https://github.com/advisories/GHSA-846f-f764-76mx)).

## Architecture

Project-reference arrows point toward dependencies:

```mermaid
flowchart LR
    Api[Orders.Api] --> App[Orders.Application]
    Api --> Infra[Orders.Infrastructure]
    Infra --> App
    App --> Domain[Orders.Domain]
    Infra --> Contracts
    Infra --> Messaging
    Worker[Notifications.Worker] --> Contracts
    Worker --> Messaging
```

Domain and Contracts have no package or project dependencies. Application references only Domain as a project dependency and owns its input validation. Infrastructure owns EF Core configuration and persistence. The API is the composition root. Worker references no Orders service layers.

`OrderFlow.Messaging` is a small shared technical library containing validated RabbitMQ options and a single, process-owned asynchronous connection. This extra library avoids duplicating connection code or coupling Notifications to Orders.Infrastructure. It contains no publishing or consumption workflows. Application ports and handlers will be introduced alongside actual use cases rather than as unused repository abstractions.

See [architecture and messaging decisions](docs/architecture.md) for the planned reliability boundaries.

## Repository structure

```text
OrderFlow.slnx
Directory.Build.props / Directory.Packages.props
global.json / .editorconfig / .env.example
.config/dotnet-tools.json
.github/workflows/ci.yml
src/
  OrderFlow.Contracts/                 # Shared wire contracts only
  OrderFlow.Messaging/                 # RabbitMQ options, connection, DI
  OrderFlow.Orders.Domain/             # Order, status, domain exception
  OrderFlow.Orders.Application/        # Input DTO, validation, DI
  OrderFlow.Orders.Infrastructure/
    Persistence/Configurations/
    Persistence/Migrations/           # InitialCreate + model snapshot
  OrderFlow.Orders.Api/                # Errors, health, config, HTTP host
  OrderFlow.Notifications.Worker/      # Independent background host
tests/
  OrderFlow.UnitTests/                 # Domain, validation, architecture
  OrderFlow.IntegrationTests/          # HTTP boundaries + container smoke test
frontend/
  src/components/ui/                  # Locally owned shadcn/ui components
  src/pages/                          # Dashboard and placeholder routes
  src/lib/                            # API boundary, query client, utilities
  src/test/
  components.json / vite.config.ts
  Dockerfile / nginx.conf / .env.example
docs/
  architecture.md
  verification.md
docker-compose.yml
```

## Prerequisites

- A serviced .NET **10** SDK. `global.json` permits stable .NET 10 feature bands; it does not roll forward to .NET 11.
- Node.js **24.13+ within Node 24**, npm **11**.
- Docker Engine/Desktop running **Linux containers**, Compose v2 with `--wait` support, and enough memory for SQL Server. The SQL Server container targets x86-64; use an appropriate host or external SQL Server on other architectures.
- Public NuGet and npm registry access for the initial restore.

Commands below run from the repository root unless stated otherwise. No `.env` file is read automatically by .NET; use environment variables or .NET user secrets for host processes.

## Start everything with Docker Compose

Copy `.env.example` to `.env` (`Copy-Item .env.example .env` in PowerShell, or `cp .env.example .env` in Bash). Set `MSSQL_SA_PASSWORD` to a strong local password and `RABBITMQ_PASSWORD` to a separate random password. Neither has a committed default. The example documents required values and optional host ports.

```sh
docker compose --profile tools config --quiet
docker compose build
docker compose up -d --wait sqlserver rabbitmq
docker compose --profile tools run --rm orders-migrations
docker compose up -d --wait --wait-timeout 180
```

Migrations are an explicit one-shot command using the API image. Normal API startup never modifies the schema. Apply migrations before expecting API readiness or frontend startup to succeed.

| Service | Default local address |
| --- | --- |
| Frontend | http://localhost:3000 |
| Orders API metadata | http://localhost:8080/api |
| API liveness | http://localhost:8080/health/live |
| API readiness | http://localhost:8080/health/ready |
| RabbitMQ management | http://localhost:15672 (credentials from `.env`) |
| SQL Server | localhost,1433 |

If Windows reports a host port conflict, optionally set these overrides in your ignored local `.env`:

```dotenv
API_PORT=18080
FRONTEND_PORT=13000
```

The defaults remain API port **8080** and frontend port **3000**. With these optional overrides, open the frontend at http://localhost:13000 and use http://localhost:18080/api or http://localhost:18080/health/ready for the API. Swagger uses http://localhost:18080/swagger when Development is enabled. Only the published host ports change; container ports and internal service connections stay the same. If the stack is already running, apply the changes with `docker compose up -d --wait --wait-timeout 180`.

All published ports bind to loopback. SQL Server and RabbitMQ use persistent named volumes and a private backend network. The frontend proxies `/api` and `/health/` to the API; nested browser routes fall back to `index.html`. The worker's container readiness marker reflects its broker connection and is removed during graceful shutdown.

Use `docker compose logs -f orders-api notifications-worker` to inspect JSON logs. Stop with `docker compose down`; volumes remain. Changing environment passwords does not rotate credentials already initialized in persistent service data.

Swagger UI (`/swagger`) and OpenAPI (`/openapi/v1.json`) are exposed only in Development. To enable them for local Compose, set `ASPNETCORE_ENVIRONMENT=Development` in `.env` and recreate the API container. They remain absent in the default Production configuration.

## Run backend and frontend on the host

First configure `.env` and start just SQL Server and RabbitMQ:

```sh
docker compose up -d --wait sqlserver rabbitmq
dotnet restore OrderFlow.slnx --locked-mode
dotnet tool restore
```

Configure the API using local .NET user secrets. Replace angle-bracket placeholders with the values from your private `.env`; use the actual host ports if changed:

```sh
dotnet user-secrets set "ConnectionStrings:Orders" "Server=localhost,1433;Database=OrderFlow;User Id=sa;Password=<your-local-sql-password>;Encrypt=true;TrustServerCertificate=true" --project src/OrderFlow.Orders.Api
dotnet user-secrets set "RabbitMq:UserName" "<your-local-rabbit-user>" --project src/OrderFlow.Orders.Api
dotnet user-secrets set "RabbitMq:Password" "<your-local-rabbit-password>" --project src/OrderFlow.Orders.Api
dotnet user-secrets set "RabbitMq:UserName" "<your-local-rabbit-user>" --project src/OrderFlow.Notifications.Worker
dotnet user-secrets set "RabbitMq:Password" "<your-local-rabbit-password>" --project src/OrderFlow.Notifications.Worker
```

Apply the initial migration with the host command below. Then start each process in a separate terminal:

```sh
dotnet run --project src/OrderFlow.Orders.Api --launch-profile http
```

```powershell
# PowerShell; use `export DOTNET_ENVIRONMENT=Development` in Bash.
$env:DOTNET_ENVIRONMENT = 'Development'
dotnet run --project src/OrderFlow.Notifications.Worker
```

```sh
cd frontend
npm ci
npm run dev
```

Visit http://localhost:5173. The development proxy targets http://localhost:8080 by default. Optionally copy `frontend/.env.example` to `frontend/.env.local` to configure a direct public `VITE_API_BASE_URL` or a different `API_PROXY_TARGET`. Direct cross-origin calls require a matching `Cors:AllowedOrigins` entry in API configuration; Development allows only http://localhost:5173 by default. Empty production origins disable cross-origin access.

`VITE_*` values are public and embedded during build. For Docker changes, rebuild the frontend image; never place secrets in frontend environment values. If using a custom RabbitMQ vhost or host ports, also set `RabbitMq:VirtualHost`, `RabbitMq:Port`, and the corresponding connection string in the host configuration.

## Database migrations

The `Orders` table uses application-generated GUIDs, required `nvarchar(200)` customer names, `decimal(18,2)` amounts, `char(3)` currency codes, string statuses, and `datetime2(7)` UTC timestamps. `UpdatedAtUtc` is nullable until an update occurs. Database checks constrain nonblank names, positive amounts, uppercase three-letter currencies, recognized statuses, and update timestamps. A descending creation-date index supports recent-order queries. Currency validation checks code shape; it does not yet validate membership in the ISO currency catalog.

For an existing Compose stack:

```sh
docker compose --profile tools run --rm orders-migrations
```

For host EF tooling, set `ConnectionStrings__Orders` in the current process. The design-time factory intentionally reads that environment variable rather than requiring a running API or broker:

```powershell
$env:ConnectionStrings__Orders = 'Server=localhost,1433;Database=OrderFlow;User Id=sa;Password=<your-local-sql-password>;Encrypt=true;TrustServerCertificate=true'
dotnet ef database update --project src/OrderFlow.Orders.Infrastructure --startup-project src/OrderFlow.Orders.Api
```

In Bash, use `export ConnectionStrings__Orders='...'` before the same `dotnet ef` command. Connection strings remain local; do not commit them. The migration-only `dotnet run --project src/OrderFlow.Orders.Api -- --migrate` command is another option when runtime configuration is already set.

After changing the model:

```sh
dotnet ef migrations add DescribeChange --project src/OrderFlow.Orders.Infrastructure --startup-project src/OrderFlow.Orders.Api --output-dir Persistence/Migrations
dotnet ef migrations has-pending-model-changes --project src/OrderFlow.Orders.Infrastructure --startup-project src/OrderFlow.Orders.Api
dotnet ef migrations script --idempotent --project src/OrderFlow.Orders.Infrastructure --startup-project src/OrderFlow.Orders.Api --output migration.sql
```

Review generated migrations and scripts before applying them to a shared database. Production deployment and migration orchestration are outside this foundation.

## Testing and quality checks

```sh
dotnet restore OrderFlow.slnx --locked-mode
dotnet build OrderFlow.slnx --configuration Release --no-restore
dotnet test OrderFlow.slnx --configuration Release --no-build
```

Unit tests cover entity invariants, input validation, and project reference boundaries. In-process API tests cover liveness, sanitized readiness failures, ProblemDetails, CORS, and environment-specific OpenAPI exposure. These do not need running infrastructure.

The container test is opt-in. The successful local verification enabled it and passed all **20 backend tests with 0 failures and 0 skips**. With Docker running, enable it to test the real SQL Server migration, persistence and database constraints, shared RabbitMQ connection, and API dependency readiness:

```powershell
$env:ORDERFLOW_RUN_CONTAINER_TESTS = '1'
dotnet test OrderFlow.slnx --configuration Release
```

For Bash: `ORDERFLOW_RUN_CONTAINER_TESTS=1 dotnet test OrderFlow.slnx --configuration Release`. Testcontainers creates disposable resources with generated test credentials and cleans them up; it does not use your Compose database.

```sh
cd frontend
npm ci
npm run lint
npm run format:check
npm test
npm run build
```

Frontend tests exercise navigation, health responses, backend unavailability, API response validation, and cancellation-signal forwarding. To extend the UI, add source-owned components with `npx shadcn@latest add <component>`, then review imports and run the checks above.

GitHub Actions is configured to run the backend container tests, frontend checks, and a separate Compose build/migration/smoke-test job. Its run status has not been verified, and no deployment is configured. See [local verification results](docs/verification.md) for the successful local checks.

## Configuration and next steps

RabbitMQ options validate host, port, vhost, credentials, and connection timeout at startup. The connection is long-lived, supports cancellation and async disposal, and delegates transport recovery to the client. Initial connection failures fail worker startup; container supervision can restart it. Recovery is not a business-message retry policy.

The Compose configuration is for local development: SQL Server Developer edition, a local administrative SQL account, HTTP, and trust of the local SQL certificate. A deployed environment needs a limited database principal, managed secrets, authenticated API access, valid TLS certificates, and deployment-specific ingress configuration. Application images run without root. `.env`, local caches, private key files, build output, and frontend dependencies are excluded from Git and Docker build contexts. `.env` is ignored by Git and is not tracked; keep credentials private and do not commit it.

Recommended implementation sequence:

1. Implement a tested create-order use case and HTTP endpoint using the existing validated input boundary.
2. Add a transactional outbox table and save orders plus events in one SQL transaction.
3. Implement publisher confirms and an outbox dispatcher, then a versioned notification consumer with idempotency, bounded retries, and a DLQ.
4. Add order read endpoints and connect the frontend placeholders to real data.
5. Add authentication, authorization, telemetry, and deployment configuration as explicit increments.
