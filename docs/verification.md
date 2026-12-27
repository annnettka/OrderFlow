# Local MVP verification

This record separates the historical MVP verification at commit `16926e6` from local verification of the subsequent release-polishing patch. [GitHub Actions run 52040242163](https://github.com/annnettka/OrderFlow/actions/runs/52040242163) passed the backend, frontend, and containers jobs for `16926e6`: 47 backend tests (23 unit, 24 integration; 0 failed, 0 skipped) and 25 frontend tests. That run does not verify the later patch, which has not been committed or submitted to hosted CI.

## Environment

- .NET SDK 10.0.401, installed host runtime 10.0.12; all projects target net10.0.
- Node 24.13.0, npm 11.6.2.
- Docker CLI 28.3.3, Compose 2.39.2, Linux containers.
- Existing ignored `.env` preserved, including API_PORT=18080 and FRONTEND_PORT=13000. Repository defaults remain 8080 and 3000.
- Network/Docker checks required network-enabled execution outside the command sandbox. Local .NET build/test checks used `--disable-build-servers -m:1`.

## Historical MVP results (`16926e6`)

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
| GitHub Actions | All 3 jobs passed in [run 52040242163](https://github.com/annnettka/OrderFlow/actions/runs/52040242163) for `16926e6` |

## Release-polishing patch: local verification

These checks apply to the uncommitted patch after `16926e6`, not to the historical CI run above. No commit, push, or hosted CI run was performed for this patch.

| Check | Patch result |
| --- | --- |
| Release backend build | Passed, 0 warnings and 0 errors |
| Full backend suite, `ORDERFLOW_RUN_CONTAINER_TESTS=1` | **47 passed: 23 unit, 24 integration; 0 failed, 0 skipped** |
| Frontend lint / formatting | Passed |
| Frontend tests | **51 passed, 0 failed** |
| TypeScript / Vite production build | Passed |
| Compose validation, including tools profile | Passed |
| Application images | All 3 rebuilt successfully |
| Updated normal stack | All 5 services healthy; only application containers recreated |
| Worker default readiness path | Actual worker and image health command passed at `/tmp/orderflow-notifications.ready` |
| Worker custom readiness path | Temporary actual worker became healthy with `Notifications__ReadinessFilePath=/tmp/orderflow custom readiness.ready`; path quoting verified |
| Missing / stale readiness files | Image health command correctly rejected both |
| Read-only runtime smoke checks | API metadata/liveness/readiness, frontend health, proxied readiness/order listing, nested SPA routes, and the deployed patched frontend bundle passed |
| Data preservation | Original SQL/RabbitMQ container IDs and named volumes unchanged; Orders / OutboxMessages / Notifications row counts remained 3 / 3 / 3; `.env` hash unchanged and file ignored/untracked |
| Patch hosted CI | Not run; the linked successful run applies only to `16926e6` |

Frontend regressions exercise delayed successful POST responses after leaving through the form link or sidebar, including leaving and reopening a new form. Cache refresh still completes, while the old submission never redirects the current page. Pending submission copy states that leaving allows submission to continue. Validation tests assert focus on the first invalid field, preserved field descriptions, an accessible error summary, and repeated submissions without focus being stolen during editing. Toast tests check a fresh six-second lifetime, replacement content in a persistent atomic live region, dismissal, and timer cleanup. Response tests reject malformed readiness states/values and invalid dates, including impossible calendar dates, while accepting valid UTC timestamps with SQL's seven-digit fractional precision.

Docker Desktop was stopped when verification began and was started for the checks. The temporary custom-path worker was stopped and automatically removed. Existing `.env`, application port overrides, SQL/RabbitMQ containers, named volumes, and database records were preserved. No migrations or business writes were needed for this patch.

### Infrastructure addresses verified against runtime

The backend network is `internal: true`. Docker inspection showed empty actual host bindings for SQL Server 1433 and RabbitMQ 5672/15672, even though Compose declares loopback port bindings. These services are internal-only in the verified Docker Desktop/Engine 28.3.3 runtime: applications use `sqlserver:1433` and `rabbitmq:5672`; RabbitMQ management is `http://rabbitmq:15672` inside that network. The documentation no longer promises localhost infrastructure endpoints. No ports or networks were added. Host .NET development requires separately host-reachable dependencies or an explicit local networking override.

API and frontend actual host mappings remain `127.0.0.1:18080 -> 8080` and `127.0.0.1:13000 -> 8080`. Committed defaults remain 8080/3000. Use `docker compose ps` and `docker port` to check actual runtime bindings rather than relying on port declarations alone.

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

The application remains a local portfolio MVP with simulated notification records, no public deployment security, no status-transition endpoints, and no automatic outbox/DLQ replay or retention jobs. Load testing and representative execution-plan/index optimization remain optional future work. See [architecture decisions](architecture.md) for concurrency and operational limits.
