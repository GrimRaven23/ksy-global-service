# DATABASE — KSY Global Service

> Source of truth: `prisma/schema.prisma`. This file mirrors it; if they
> disagree, the schema wins.

## Engine

PostgreSQL via Supabase (`DATABASE_URL` pooled pgBouncer, `DIRECT_URL` direct).
Prisma ORM v7 (driver adapters). Health probe: `GET /api/health` runs `SELECT 1`.

## How the project links to the database

1. **Connection strings** live in `.env.local` (or `.env`) — copy
   `.env.example` and fill in the Supabase pooler URL (`DATABASE_URL`,
   port 6543) and the direct URL (`DIRECT_URL`, port 5432). Never commit
   them. On Vercel, set the same two variables in Project Settings →
   Environment Variables (Production + Preview + Development).
2. **`prisma.config.ts`** (repo root) is the Prisma 7 config entry point: it
   loads `.env.local` then `.env` with `node:fs` (Prisma 7 no longer auto-loads
   `.env`), and resolves `DIRECT_URL` with a fallback to `DATABASE_URL`.
3. **Runtime** — `src/lib/db/prisma.ts` constructs `new PrismaClient({ adapter:
   new PrismaPg({ connectionString: process.env.DATABASE_URL }) })`
   (`@prisma/adapter-pg` + `pg`). Everything imports the singleton through
   `@/lib/prisma` (a re-export), including `prisma/seed.ts`.
4. **Migrations** — `npx prisma migrate deploy` uses `DIRECT_URL` via
   `prisma.config.ts`; `npx prisma generate` regenerates the client after
   schema changes.

If the app boots but every query fails with a connection error, the link is
wrong: check that `DATABASE_URL` points at the **pooler** (6543) and that the
Supabase project allows your IP / uses the pooler password (not the REST key).

## Entities

| Model | Table | Purpose |
|---|---|---|
| `User` | `users` | Accounts. `role: UserRole`, `status`, `mustChangePassword`, `lastLoginAt`. |
| `CompanySettings` | `company_settings` | Single row `company_main`. Legal, contact, bank, TVA defaults. |
| `Customer` | `customers` | Persistent clients. Indexed on `name`, `phone`. |
| `Document` | `documents` | PROFORMA + DEFINITIVE. `@unique num`. Snapshots (company + customer), `convertedFromId @unique`, `finalizedAt/By`. |
| `DocumentItem` | `document_items` | Lines, cascade-delete with document. |
| `DocumentVersion` | `document_versions` | `@@unique(documentId, version)`. Written in-transaction on every create/update/status change/conversion. |
| `DeliveryNote` | `delivery_notes` | BL. `@unique num`, optional `documentId`, snapshots, `finalizedAt/By`. |
| `DeliveryNoteItem` | `delivery_note_items` | BL lines, cascade-delete. |
| `AuditEvent` | `audit_events` | Who/what/when per critical op. Indexed `(action)`, `(entityType, entityId)`, `(userId)`, `(createdAt)`. |
| `DocumentSequence` | `document_sequences` | `@@unique(type, year)`. `PROFORMA→PF-YYYY-NNN`, `DEFINITIVE→FAC-YYYY-NNN`, `DELIVERY→BL-YYYY-NNN`. |
| `RateLimit` | `rate_limits` | DB-backed throttling. |

## Relationships

```
CompanySettings 1───* Document / DeliveryNote
Customer 1───* Document / DeliveryNote
Document 1───* DocumentItem (cascade)
Document 1───* DeliveryNote (documentId, restrict on delete if linked)
Document 1───0/1 Document (convertedFromId @unique: PF → DF)
User 1───* AuditEvent
```

## Statuses (canonical)

`DRAFT → EMISE` (finalisée), `→ CANCELLED`, PF `→ CONVERTED`.
Legacy `FINALIZED` rows are backfilled to `EMISE` (migration
`20260910000000`); code normalizes `FINALIZED→EMISE` and aggregates both.

## Migrations

| Migration | Content |
|---|---|
| `20260909*` | Baseline: rate limits, conversion link, must-change-password, versions + indexes. |
| `20260910000000` | `UserRole` += `DEVELOPER`; backfill `FINALIZED→EMISE`. ⚠️ `ADD VALUE` may need psql outside a transaction. |
| `20260910000001` | `finalized_at/by` on documents + delivery_notes; backfill from `updated_at`. |

DB unreachable from this environment during P0/P1 (Supabase P1001);
`migrate deploy` is a manual production step (see RUNBOOK/DEPLOY).
