# Intelligent Scheduling Platform Architecture & Delivery Plan

## 1. Solution Overview

The system is an intelligent scheduling assistant that:

- Conducts adaptive, LLM-powered interviews covering work, personal responsibilities, habits, and rest.
- Iteratively produces and refines schedules until the user approves a final plan.
- Publishes approved schedules to individual `.ics` calendar feeds for subscription.
- Supports authenticated users with multiple ongoing schedules.
- Stores relational metadata in SQLite and ICS documents in MongoDB.
- Abstracts the LLM interface to avoid vendor lock-in.

## 2. High-Level Architecture

### 2.1 Frontend Layer

- **Framework:** SvelteKit with Tailwind v4 + Skeleton UI.
- **Features:** Chat-style conversation UI, schedule preview (timeline/table), edit requests, calendar link management.
- **Real-Time Updates:** Fetch + Server-Sent Events (SSE) or WebSockets for streaming LLM responses and preview updates.

### 2.2 API Layer (Hono)

- **Delivery:** REST + WebSocket endpoints.
- **Middleware:** JWT authentication, rate limiting, error handling, logging.
- **Modules:** Auth (`/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`), Schedule (`/admin/schedules`, `/admin/schedules/:id/qa`), Conversation, Calendar, Notifications, LLM Gateway.

### 2.3 Service Layer

- **Conversation Service:** Manages question generation, topic coverage, answer persistence.
- **Schedule Service:** Invokes LLM to create/update schedules, normalizes events, tracks status.
- **Calendar Service:** Serializes final plan to RFC 5545 ICS, stores in MongoDB, publishes via signed URLs.
- **LLM Abstraction:** Strategy pattern wrapping provider SDKs (OpenAI, Anthropic, Google, Local) with shared prompts and strict output validation.
- **Notification Service:** Emails or in-app alerts for approvals, updates, weekly check-ins.
- **Background Jobs:** Handles long-running LLM tasks, periodic re-planning, ICS regeneration.

### 2.4 Data Layer

- **Cloudflare D1 (via Drizzle):** Users, schedules, conversation history, event metadata in all environments.
- **MongoDB:** `calendar_documents` collection storing final ICS text, versioning, timestamps.
- **Redis (optional):** Short-lived conversation cache, rate limits, queued job coordination.

### 2.5 External Integrations

- Calendar clients subscribing to `.ics` URLs.
- Email/notification provider (Resend, SendGrid, etc.).
- Optional analytics/logging platforms.

### 2.6 Developer Tooling

- Database scripts use the modern Drizzle CLI commands: `pnpm run db:generate`, `pnpm run db:migrate`, and `pnpm run db:push`.
- All scripts share `drizzle.config.ts`, which now points to `src/lib/server/db/schema.ts` for schema definitions and `drizzle/` for generated SQL.

## 3. Data Model

### 3.1 SQLite Tables

- `users`: `id`, `email`, `password_hash`, `name`, `created_at`, `updated_at`.
- `schedules`: `id`, `user_id`, `title`, `status` (collecting, preview, approved, active, archived), `preferences_json`, `ics_slug`, timestamps.
- `schedule_sessions`: `id`, `schedule_id`, `current_stage`, `message_pointer`, timestamps.
- `questions_answers`: `id`, `schedule_session_id`, `question`, `answer`, `topic_tags`, `confidence`, `created_at`.
- `events`: `id`, `schedule_id`, `title`, `start_time`, `end_time`, `description`, `created_at`.
- `sessions`: `id`, `user_id`, `refresh_token_hash`, `created_at`, `expires_at`, `revoked_at`.

### 3.2 MongoDB Collections

- `calendar_documents`: `{ _id: schedule_id, ics: string, version, lastModified }`.
- Optional `conversation_snapshots` for embeddings/prompt caching.

## 4. Request Flow

1. User creates schedule → `status = collecting`.
2. Frontend requests `/api/schedules/:id/questions/next`.
3. Conversation service builds prompt from stored answers, delegates to LLM provider.
4. User answers through `/api/schedules/:id/answers`.
5. Once coverage thresholds met, schedule service requests initial plan from LLM.
6. Preview returned; user reviews, requests changes; iterative updates through modify endpoint.
7. On approval, calendar service serializes ICS, stores in MongoDB, and emits signed `.ics` link.
8. Final link shown in UI; background jobs monitor for periodic adjustments.

## 5. Security & Observability

- Argon2/bcrypt password hashing, JWT access + refresh tokens, schedule-specific RBAC.
- Rate limiting on conversation endpoints, audit logging, input validation.
- Observability with structured logging, OpenTelemetry traces, metrics dashboards.
- ICS URLs generated as unguessable slugs; optional private feeds requiring token parameters.
