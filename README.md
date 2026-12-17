<div align="center">

# Role-Based Scheduling API (NestJS + Prisma + Redis)

**REST API backend for academic groups, alternating even/odd week timetables, Redis-backed sessions and role-based access control**

[![CI](https://github.com/galtsevEgor/university-jornal/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/galtsevEgor/university-jornal/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-194C3F?style=flat-square)](LICENSE)
![NestJS 10](https://img.shields.io/badge/NestJS-10-194C3F?style=flat-square&logo=nestjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-181715?style=flat-square&logo=typescript&logoColor=white)
![Prisma 5](https://img.shields.io/badge/Prisma-5.22-181715?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL 15](https://img.shields.io/badge/PostgreSQL-15-181715?style=flat-square&logo=postgresql&logoColor=white)
![Redis 5](https://img.shields.io/badge/Redis-Session%20Store-181715?style=flat-square&logo=redis&logoColor=white)
![Docker Compose](https://img.shields.io/badge/Docker%20Compose-Postgres%20%2B%20Redis-194C3F?style=flat-square)

</div>

<p align="center">
  <img src="assets/architecture-erd.png" alt="Role-Based Scheduling API request flow, RBAC guards and Prisma alternating-week ERD" width="100%" />
</p>

> **Repository scope:** Backend TypeScript code sample built with NestJS, Prisma and Redis. It models alternating even/odd week class schedules, session authentication with argon2 password verification, and custom role decorators (`AuthGuard` + `RolesGuard`).

---

## Key Capabilities

- **Session Authentication & Security:** Stateful sessions powered by `express-session` and `connect-redis` over `ioredis` with `HttpOnly` signed cookies (`cookie-parser`), global `ValidationPipe({ transform: true })`, CORS configuration and `argon2` password hashing (`src/auth/`). User responses omit password hashes.
- **Role-Based Access Control (RBAC):** Custom `@Authorization(...roles)` decorator combining `AuthGuard` (validates `session.userId` and attaches `request.user`) and `RolesGuard` supporting `STUDENT`, `TEACHER`, `MODERATOR` and `ADMIN` roles (`src/auth/guard/`, `src/auth/decorators/`). All resource controllers enforce session authentication for reads and role-restricted writes.
- **OpenAPI / Swagger Documentation:** Interactive API specification exposed at `/docs` via `@nestjs/swagger` with cookie auth scheme (`session`).
- **Alternating-Week Timetable Schema:** Each `Group` links 1:1 to a `Schedule` containing six `DayOfWeek` buckets (`MONDAY` - `SATURDAY`), ordered `Lesson` slots (`position`) and `evenWeek` / `oddWeek` relations to `SubjectInstance` records (`isPermanent` flag + `LECTURE`, `LAB`, `PRACTICE` subject types).

---

## API Endpoints & RBAC Matrix

| Module | Endpoints | Access Policy | Notes |
| --- | --- | --- | --- |
| `auth` | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout` | Public | Self-registration is restricted to `STUDENT` (privileged roles rejected with `403`); manages Redis session cookies |
| `users` | `GET /users` | `ADMIN`, `MODERATOR` | Lists users with password hashes excluded |
| `group` | `GET /group`, `GET /group/:id` | Authenticated | Reads student groups and schedule data; `students` projection omits emails, password hashes and account settings |
| `group` | `POST /group`, `PATCH /group/:id`, `DELETE /group/:id` | `ADMIN`, `MODERATOR` | Creates, updates or removes student groups |
| `schedule` | `GET /schedule/:id` | Authenticated | Retrieves schedule details by identifier |
| `day-of-week` | `GET /day-of-week/day/:id`, `GET /day-of-week/:scheduleId` | Authenticated | Reads daily timetable buckets for a schedule |
| `lesson` | `GET /lesson/day/:dayId`, `GET /lesson/group/:groupId`, `GET /lesson/:lessonId` | Authenticated | Reads a day, a group timetable, or one lesson by ID |
| `lesson` | `PUT /lesson/:lessonId`, `DELETE /lesson/:lessonId` | `ADMIN`, `MODERATOR`, `TEACHER` (own subjects only) | Validates referenced subject IDs; `TEACHER` can only assign/modify/clear lessons containing their own subjects |
| `subject` | `GET /subject`, `GET /subject/:id` | Authenticated | Reads subjects (`LECTURE`, `LAB`, `PRACTICE`) |
| `subject` | `POST /subject`, `PATCH /subject/:id`, `DELETE /subject/:id` | `ADMIN`, `MODERATOR` | Creates, updates or deletes subjects; validates `teacherId` has role `TEACHER` on both create and update |
| `subject-instance` | `GET /subject-instance`, `GET /subject-instance/:id` | Authenticated | Reads alternating even/odd week lesson assignments |
| `subject-instance` | `POST /subject-instance`, `PATCH /subject-instance/:id`, `DELETE /subject-instance/:id` | `ADMIN`, `MODERATOR`, `TEACHER` (own subjects only) | Requires at least one linked lesson slot (`lessonEvenId`/`lessonOddId`); `TEACHER` restricted to owned subjects |

---

## Core Data Model (`prisma/schema.prisma`)

- **Identity & Auth:** `User` (`id`, `email`, `password`, `displayName`, `role`, `isVerified`, `isTwoFactorEnabled`, `method`), `Account` (OAuth provider tokens), `Token` (`VERIFICATION`, `TWO_FACTOR`, `PASSWORD_RESET`).
- **Scheduling Hierarchy:** `Group` -> `Schedule` (`1:1`) -> `DayOfWeek` (`MONDAY..SATURDAY`) -> `Lesson` (`position`, `evenWeek`, `oddWeek`) -> `SubjectInstance` (`isPermanent`) -> `Subject` (`name`, `type`, `teacherId`).

---

## Local Setup

Requires Node.js (v20+) and Docker Desktop (for PostgreSQL 15 and Redis 5):

```sh
cp .env.example .env
docker compose up -d
npm ci
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```

Once running, OpenAPI / Swagger docs are available at `http://localhost:<APPLICATION_PORT>/docs`.

Additional verification scripts (matching `.github/workflows/ci.yml`):

```sh
npm ci
npx prisma generate
npm run lint:check
npm test
npm run build
```

Target a single access-control integration suite:

```sh
npx jest src/schedule/schedule-access.spec.ts
```

> Default infrastructure containers in `docker-compose.yml` bind PostgreSQL on `5433` (mapped to container `5432`) and Redis on `6379`. Update `ALLOWED_ORIGIN` and secret values in `.env` before non-local deployment.

---

## Verification Scope & Known Limitations

- **Test boundary:** Unit and HTTP integration suites (`src/auth/guard/*.spec.ts`, `src/auth/rbac.spec.ts`, `src/schedule/schedule-access.spec.ts`) exercise real NestJS controllers, services, DTO validation pipes, and RBAC guards over mocked `PrismaService` and in-memory session middleware. The separate [persistence test](test/session.integration.mjs) launches the compiled API with disposable PostgreSQL 15 and Redis 7 services. It exercises signup, role enforcement, session reuse after a process restart, logout, login and a stale session after account removal.
- **Reproduce persistence checks.** Follow the [CI service definitions](.github/workflows/ci.yml) with isolated test services on loopback ports 15432 and 16379. Reserve port 18081 for the API. Run `npm ci`, `npx prisma generate`, and `npm run build`. Run `npx prisma migrate deploy` with `POSTGRES_URI=postgresql://test:test@127.0.0.1:15432/scheduling_test` for that command only. Then run `npm run test:e2e`. The test process has fixed local endpoints, random session secrets, a unique Redis prefix and a disposable user. Do not use a shared database.
- **Role provisioning:** Public `POST /auth/register` only creates `STUDENT` accounts; `TEACHER`, `MODERATOR`, and `ADMIN` accounts must be seeded or promoted out-of-band because no admin role-assignment endpoint exists yet.
- **Cross-group read access:** Authenticated read endpoints (`group`, `schedule`, `day-of-week`, `lesson`, `subject`, `subject-instance`) are intentionally open to any logged-in user (no per-group tenant isolation for students).
- **Route changes for existing clients.** Use `GET /lesson/group/:groupId` for group queries. `GET /lesson/:lessonId` now returns a single lesson. Pass a group ID to `DELETE /group/:id`.
- **Limitations.** `Account` and `Token` Prisma models have no active OAuth/2FA/verification controllers yet.
