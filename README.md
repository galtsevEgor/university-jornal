<div align="center">

# Role-Based Scheduling API (NestJS + Prisma + Redis)

**REST API backend for academic groups, alternating even/odd week timetables, Redis-backed sessions and role-based access control**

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

- **Session Authentication & Security:** Stateful sessions powered by `express-session` and `connect-redis` over `ioredis` with `HttpOnly` signed cookies (`cookie-parser`), global `ValidationPipe({ transform: true })`, CORS configuration and `argon2` password hashing (`src/auth/`).
- **RBAC Building Blocks:** Custom `@Authorization(...roles)` decorator combining `AuthGuard` (validates `session.userId` and attaches `request.user`) and `RolesGuard` supporting `STUDENT`, `TEACHER`, `MODERATOR` and `ADMIN` roles (`src/auth/guard/`, `src/auth/decorators/`). Note: individual resource routes currently expose endpoints directly during development; apply `@Authorization(...)` per route as access rules tighten.
- **Alternating-Week Timetable Schema:** Each `Group` links 1:1 to a `Schedule` containing six `DayOfWeek` buckets (`MONDAY` - `SATURDAY`), ordered `Lesson` slots (`position`) and `evenWeek` / `oddWeek` relations to `SubjectInstance` records (`isPermanent` flag + `LECTURE`, `LAB`, `PRACTICE` subject types).

---

## API Endpoints

| Module | Endpoints | Notes |
| --- | --- | --- |
| `auth` | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout` | Creates/verifies credential users and manages Redis session cookies |
| `users` | `GET /users` | Lists user records via `UserService` |
| `group` | `GET /group`, `GET /group/:id`, `POST /group`, `PATCH /group/:id`, `DELETE /group/:id` | Manages student groups and associated schedule data |
| `schedule` | `GET /schedule/:id` | Retrieves schedule details by identifier |
| `day-of-week` | `GET /day-of-week/:scheduleId`, `GET /day-of-week/day/:id` | Reads daily timetable buckets for a schedule |
| `lesson` | `GET /lesson/:lessonId`, `GET /lesson/day/:dayId`, `PUT /lesson/:lessonId`, `DELETE /lesson/:lessonId` | Reads, updates or deletes ordered lesson slots |
| `subject` | `GET /subject`, `GET /subject/:id`, `POST /subject`, `PATCH /subject/:id`, `DELETE /subject/:id` | CRUD for subjects (`LECTURE`, `LAB`, `PRACTICE`) linked to teachers |
| `subject-instance` | `GET /subject-instance`, `GET /subject-instance/:id`, `POST /subject-instance`, `PATCH /subject-instance/:id`, `DELETE /subject-instance/:id` | CRUD for alternating even/odd week lesson assignments |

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

Additional scripts from `package.json`:

```sh
npm run build
npm run lint
npm test
```

> Default infrastructure containers in `docker-compose.yml` bind PostgreSQL on `5433` (mapped to container `5432`) and Redis on `6379`. Update `ALLOWED_ORIGIN` and secret values in `.env` before non-local deployment.
