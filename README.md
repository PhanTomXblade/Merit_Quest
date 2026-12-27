# MeritQuest

MeritQuest is an educational and examination-preparation platform built as a TypeScript monorepo for HSC, Medical, and University admission students.

## Monorepo Structure

- `apps/web` (`@meritquest/web`) — Next.js 15 App Router frontend + Hono API (`/api/*`) + Better Auth + Groq AI Tutor + Cloudflare R2 uploads + Nodemailer/Resend email
- `packages/db` (`@meritquest/db`) — PostgreSQL + Drizzle ORM (`0.33.0`) schema, migrations, and idempotent seeder with 15 Bangla/English question bank & study note JSON datasets
- `packages/shared` (`@meritquest/shared`) — Shared Zod schemas, negative-marking score calculation (`-0.25`), and AI Tutor prompt helpers

## Tech Stack

- **Monorepo & Tooling:** pnpm, Turborepo, TypeScript (`strict: true`), Biome (`1.8.3`), `tsx`
- **Frontend:** Next.js 15 (App Router), React 19, Tailwind CSS v4, Radix UI, Lucide React, Framer Motion, Recharts, `next-themes`, Sonner, TanStack Query, Zustand, React Hook Form + Zod, `date-fns`
- **Backend & Auth:** Hono, Better Auth (`0.3.0`), `bcryptjs`, Pino + `pino-pretty`
- **Data & Cache:** PostgreSQL 16 + Drizzle ORM + `postgres.js`, Redis 7 (`ioredis` / `@upstash/redis`)
- **Real-Time, AI, Storage & Email:** Groq SDK, AWS SDK v3 (Cloudflare R2), Nodemailer + Mailpit (dev) / Resend (prod)

## Local Development

1. Start PostgreSQL, Redis, and Mailpit with Docker:

   ```bash
   docker compose up -d
   ```

2. Push the Drizzle schema and seed all question banks, study notes, and the demo student account:

   ```bash
   pnpm db:push
   pnpm db:seed
   ```

3. Start the development server:

   ```bash
   pnpm dev
   ```

   - Web App & API: `http://localhost:3000`
   - Mailpit Email UI: `http://localhost:8025`

### Demo Account

- **Email:** `demo@meritquest.dev`
- **Password:** `MeritQuest123!`

### Optional Environment Variables (`.env`)

- `GROQ_API_KEY` — enables Groq `llama-3.3-70b-versatile` AI Tutor responses
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` — Cloudflare R2 object storage for avatar uploads (falls back to inline data URLs locally if unset)
- `RESEND_API_KEY` — production transactional email (uses local Mailpit SMTP in development)
