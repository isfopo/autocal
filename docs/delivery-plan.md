# Delivery Plan

## Epics & Tasks

### Epic 1 – Foundational Setup

- Validate repo tooling (lint, format, Tailwind).
- Align database CLI workflow on `pnpm run db:generate`, `pnpm run db:migrate`, and `pnpm run db:push` scripts.
- Add `.env.example`, secrets loading, health checks.

### Epic 2 – Authentication & User Management ✅

- Configure SQLite ORM migrations (`users`, `sessions`).
- Implement auth service (register/login/refresh/logout).
- Build JWT middleware and frontend auth flows.

### Epic 3 – Schedule Metadata & Conversation Persistence ✅

- Extend schema (`schedules`, `schedule_sessions`, `questions_answers`).
- Implement repositories/services for CRUD and status transitions.
- Add admin/debug endpoints.

### Epic 4 – LLM Abstraction Layer

- Define provider interface & prompt templates.
- Implement default provider adapter (OpenAI or chosen vendor).
- Response validation, token usage tracking, error handling.

### Epic 5 – Conversational Flow Engine

- Conversation service for next-question logic & topic coverage.
- Create question taxonomy and thresholds.
- Build chat UI with streaming and progress indicators.

### Epic 6 – Schedule Generation & Editing

- Schedule service for initial plan generation & normalization.
- Preview endpoints and frontend visualization.
- Modify schedule flow (free-text edits, re-generation loop).

### Epic 7 – Calendar Generation & Publishing

- Implement ICS serializer and Mongo storage.
- Serve `.ics` feed via signed slug & caching headers.
- UI for calendar link management.

### Epic 8 – Background Processing & Notifications

- Introduce job queue for long LLM tasks and periodic refreshes.
- Implement notification pipeline (email/web push).
- Monitor jobs with admin tooling.

### Epic 9 – Observability, Security & Compliance

- Add tracing, metrics, and structured logging.
- Implement audit logging and abuse detection.
- Harden input validation and secrets management.

### Epic 10 – Deployment & DevOps ✅

- Infrastructure setup (Cloudflare Workers + D1).
- CI pipeline for lint/test/build/migrations.
- Staging environment with seed data.
- Backup/restore procedures for D1.
- Migrated from Vercel to Cloudflare Workers adapter.
- Updated database from SQLite to D1 for production.
