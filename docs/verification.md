# Initialization verification

This file records verification in the local Windows initialization environment. CI is configured but has not been executed from this workspace.

## Environment

- .NET SDK 10.0.401, installed .NET runtime 10.0.12; project target remains net10.0.
- Node 24.13.0, npm 11.6.2.
- Docker CLI 28.3.3, Compose 2.39.2. Docker's Linux engine named pipe is absent, so container startup is unavailable.
- The sandbox required network-enabled execution to reach NuGet/npm. Local .NET checks used `--disable-build-servers -m:1` to avoid restricted MSBuild server/process reuse.

## Results

| Check | Result |
| --- | --- |
| NuGet restore and local EF tool restore | Passed after updating packages and pinning the patched PKCS transitive dependency |
| Locked NuGet restore | Passed |
| Direct/transitive NuGet vulnerability audit | No known vulnerable packages reported by the configured sources |
| Entire .NET solution, Release | Passed, zero warnings/errors |
| Backend unit tests | 12 passed, including project reference boundaries |
| ASP.NET Core in-process integration tests | 7 passed |
| Docker infrastructure integration test | 1 explicitly skipped; Docker daemon unavailable |
| Initial EF migration generation | Passed |
| EF pending model changes | None |
| Idempotent migration SQL generation | Passed without connecting to a database |
| Frontend lint | Passed |
| Clean frontend install (`npm ci`) | Passed |
| Frontend Prettier check | Passed |
| Frontend Vitest/React Testing Library | 8 passed |
| Frontend TypeScript and Vite production build | Passed |
| npm dependency audit | Zero known vulnerabilities reported |
| Browser frontend smoke check | Dashboard rendered correctly, unavailable-backend state displayed, Orders/Create Order navigation worked |
| Compose configuration with temporary process-only validation credentials | Passed, including the tools profile |
| Credential signature scan and configuration review | No high-confidence credential signatures or real credentials found in non-ignored repository files; secret/cache paths are ignored |
| Git whitespace check | Passed |

The browser could reach the loopback development server after it was restarted with local network access outside the command sandbox. The temporary server was stopped after verification.

Generation and SQL script validation do not demonstrate that the migration has been applied to SQL Server. Docker image builds, SQL/RabbitMQ runtime behavior, migration application, worker container health, nginx proxy behavior, and Compose smoke tests could not be executed locally. The opt-in Testcontainers test and the Compose CI job are provided to exercise these paths on a Docker-capable host.

See README.md for repeatable commands. Any later code changes should be verified again using the relevant checks.
