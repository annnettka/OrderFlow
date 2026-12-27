# Local MVP verification

This record describes checks executed against the implemented MVP in the local Windows environment. GitHub Actions is configured, but a hosted CI run has **not** been verified.

## Environment

- .NET SDK 10.0.401, installed host runtime 10.0.12; all projects target net10.0.
- Node 24.13.0, npm 11.6.2.
- Docker CLI 28.3.3, Compose 2.39.2, Linux containers.
- Existing ignored `.env` preserved, including API_PORT=18080 and FRONTEND_PORT=13000. Repository defaults remain 8080 and 3000.
- Network/Docker checks required network-enabled execution outside the command sandbox. Local .NET build/test checks used `--disable-build-servers -m:1`.

## Final results

| Check | Verified result |
| --- | --- |
| Locked NuGet restore | Passed |
| Entire .NET solution, Release | Passed, zero warnings/errors |
| Backend unit tests | **23 passed** |
| Backend integration tests, Docker enabled | **24 passed** |
| Complete backend suite | **47 passed, 0 failed, 0 skipped** |
| Direct/transitive NuGet vulnerability audit | No known vulnerable packages reported by configured sources |
| Both EF Core contexts: pending model changes | None |
| Both EF Core contexts: idempotent SQL generation | Passed |
| Clean frontend install (`npm ci`) | Passed; npm reported zero known vulnerabilities |
| Frontend lint | Passed |
| Frontend Prettier check | Passed |
| Frontend Vitest / React Testing Library | **25 passed, 0 failed** |
| TypeScript and Vite production build | Passed |
| Docker Compose configuration | Passed, including tools profile |
| Orders API, Notifications Worker, frontend images | All 3 built successfully from the final source |
| Orders migration | AddTransactionalOutboxAndQueryIndexes applied successfully to existing SQL Server database |
| Notifications migration | InitialNotifications applied successfully to independent OrderFlowNotifications database |
| Normal Compose services | All 5 running and healthy |
| Swagger and metadata | Swagger HTTP 200; `/api` returns service/version metadata |
| API readiness | Healthy; SQL Server and RabbitMQ both Healthy |
| Actual API creation through frontend proxy | 201 Created; correct public-port Location header and retrievable persisted order |
| Actual list queries | Search, status filtering, sorting controls, and pagination metadata verified |
| Actual outbox/worker processing | Processed outbox row and one durable simulated notification confirmed in SQL |
| Browser workflow | Client validation, successful creation/toast/redirect, details, list/search/filter/empty states, sorting controls, and refreshed dashboard counts passed |
| Responsive browser check | Form tested at a 390x844 viewport with no horizontal document overflow; viewport override reset afterward |
| Screenshots | Saved from the actual running app in `docs/screenshots/` |
| Credential signature scan and configuration review | No high-confidence credential signatures or real credentials found in non-ignored source/configuration files |
| Local `.env` / staging | `.env` ignored and untracked; no staged files |
| Git whitespace check | Passed |
| GitHub Actions | Configured; hosted results unverified |

## Reliability coverage

The integration suite uses real SQL Server and RabbitMQ Testcontainers, independently of the user's Compose data. It verifies:

- Order creation, exact decimal persistence, retrieval, 404s, input validation, search, status filtering, pagination, and stable date ordering.
- Relational database constraints and rollback of an order insert when its outbox insert fails.
- Confirmed persistent publication, mandatory unroutable publication failure, scheduled backoff, and retry exhaustion.
- Concurrent outbox lease exclusion, expired-claim recovery, and interruption after confirmation but before the SQL processed mark.
- Duplicate notification consumption, worker restart, concurrent consumer inserts, and conflicting EventId payload handling.
- Delayed retry followed by success, exhausted retries to DLQ, and malformed/unsupported/invalid message dead-lettering with preserved identity and diagnostics.
- HTTP ProblemDetails, liveness/readiness behavior, CORS, environment-specific OpenAPI, and production project dependency boundaries.

Faults are injected through test-only publisher/processor decorators while the database and broker remain real. This is not a load test or a claim that every possible infrastructure failure has been exercised. The delivery model is at least once; duplicate messages remain possible.

## Runtime evidence and data preservation

The local Compose upgrade retained the existing SQL Server/RabbitMQ containers, named volumes, and order data. Only application containers were rebuilt/recreated. Both migrations were applied explicitly; no volume deletion or automatic startup migration was used.

A clearly labeled `OrderFlow MVP verification` order was created through http://localhost:13000/api/orders. The response returned 201 and a Location using port 13000, and a subsequent GET returned the same ID and exact amount. SQL inspection confirmed its processed outbox event and a single simulated notification record.

A second, clearly labeled `Browser workflow verification` order was created through the actual React form. The browser showed the success toast, persisted details, filtered results, and refreshed dashboard counts. These verification orders remain in the local demonstration database; no existing records were deleted.

The running addresses remain:

- Frontend: http://localhost:13000
- API: http://localhost:18080/api
- Readiness: http://localhost:18080/health/ready
- Swagger: http://localhost:18080/swagger (Development only)

## Repeating the checks

Use the setup and testing commands in [README.md](../README.md), with `ORDERFLOW_RUN_CONTAINER_TESTS=1` for the full backend suite. For Release EF checks, use `--configuration Release --no-build`; EF's `-c` option selects a context rather than a build configuration.

To upgrade the local stack without deleting data:

```sh
docker compose --profile tools config --quiet
docker compose build
docker compose up -d --wait sqlserver rabbitmq
docker compose --profile tools run --rm orders-migrations
docker compose --profile tools run --rm notifications-migrations
docker compose up -d --wait --wait-timeout 180
```

For Windows conflicts, keep optional `API_PORT=18080` and `FRONTEND_PORT=13000` in the private ignored `.env`. Defaults in committed configuration stay 8080/3000. Do not commit credentials or `.env`.

The application remains a local portfolio MVP with simulated notification records, no public deployment security, no status-transition endpoints, and no automatic outbox/DLQ replay or retention jobs. See [architecture decisions](architecture.md) for concurrency and operational limits.
