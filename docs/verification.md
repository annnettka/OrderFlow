# Local verification

This file records the initialization checks and successful follow-up infrastructure verification on Windows. GitHub Actions is configured, but its run status has not been verified.

## Environment

- Initialization toolchain: .NET SDK 10.0.401, installed .NET runtime 10.0.12; project target remains net10.0.
- Initialization frontend toolchain: Node 24.13.0, npm 11.6.2.
- Docker CLI 28.3.3, Compose 2.39.2. Local infrastructure verification completed successfully with Linux containers.
- Initial sandboxed checks required network-enabled execution for NuGet/npm and used `--disable-build-servers -m:1` for .NET. The follow-up backend run enabled the real Testcontainers infrastructure test.

## Results

| Check | Result |
| --- | --- |
| NuGet restore and local EF tool restore | Passed after updating packages and pinning the patched PKCS transitive dependency |
| Locked NuGet restore | Passed |
| Direct/transitive NuGet vulnerability audit | No known vulnerable packages reported by the configured sources |
| Entire .NET solution, Release | Passed, zero warnings/errors |
| Complete backend suite with container tests enabled | **20 passed, 0 failed, 0 skipped** |
| Backend unit tests | 12 passed, including project reference boundaries |
| ASP.NET Core in-process integration tests | 7 passed |
| Real Testcontainers infrastructure integration test | 1 passed, including SQL Server migration/persistence, RabbitMQ connection, and API readiness |
| Application Docker image builds | All 3 passed: Orders API, Notifications Worker, and React frontend |
| Docker Compose services | All 5 healthy: SQL Server, RabbitMQ, Orders API, Notifications Worker, and frontend |
| Initial EF migration generation | Passed |
| Initial EF Core migration application | Successfully applied to SQL Server |
| EF pending model changes | None |
| Idempotent migration SQL generation | Passed without connecting to a database |
| Swagger UI and API metadata | Swagger UI and `GET /api` work |
| API readiness | `GET /health/ready` confirms SQL Server and RabbitMQ are healthy |
| Frontend lint | Passed |
| Clean frontend install (`npm ci`) | Passed |
| Frontend Prettier check | Passed |
| Frontend Vitest/React Testing Library | 8 passed |
| Frontend TypeScript and Vite production build | Passed |
| npm dependency audit | Zero known vulnerabilities reported |
| Browser frontend smoke check | Dashboard rendered correctly and Orders/Create Order navigation worked |
| React frontend/API communication | Passed; the frontend successfully communicates with the API |
| Compose configuration | Passed, including the tools profile |
| Credential signature scan and configuration review | No high-confidence credential signatures or real credentials found in non-ignored repository files; secret/cache paths are ignored |
| Local environment file | `.env` is ignored by Git and is not tracked |
| Git whitespace check | Passed |
| GitHub Actions | Configured; run status not verified |

These successful local results include image builds, live migration application, dependency readiness, frontend/API communication, and the real Testcontainers integration test. GitHub Actions results remain unverified.

## Optional Windows host port overrides

If Windows reports a host port conflict, optionally set the following in the ignored local `.env` file:

```dotenv
API_PORT=18080
FRONTEND_PORT=13000
```

The defaults remain API port **8080** and frontend port **3000**. These optional overrides affect published host ports only; container ports and service-to-service connections stay the same. With the overrides, use http://localhost:18080/api, http://localhost:18080/health/ready, and http://localhost:13000. Swagger is available at http://localhost:18080/swagger when the API runs in Development.

After changing local port values, run `docker compose up -d --wait --wait-timeout 180` to apply them. Keep credentials private and do not commit `.env`.

See [README.md](../README.md) for repeatable setup, migration, and testing commands. Any later code changes should be verified again using the relevant checks.
