# GoalPilot

AI-powered, goal-based financial planning and simulation MVP for first-time
earners (see `docs/Plan.md` for the full engineering specification).

## Stack

- Next.js App Router, TypeScript, Tailwind CSS
- PostgreSQL + Prisma ORM (Prisma 7 client workflow)
- Zod validation, Recharts charts, Vitest
- Financial engine in `src/lib/allocation-engine/` (pure TypeScript, deterministic)

## Local development

1. Copy `.env.example` to `.env` (values preset for the local Docker database).
2. Start PostgreSQL:

   ```bash
   docker compose up -d
   ```

3. Generate the Prisma client and apply migrations:

   ```bash
   npm run db:generate
   npm run db:migrate
   ```

4. Run the app:

   ```bash
   npm run dev
   ```

   Open http://localhost:3000 and sign in with the demo account.

## Demo user

`POST /api/auth/demo-login` creates/signs in `demo@goalpilot.local` and sets an
HttpOnly session cookie. No real credentials or money are involved — this is a
planning simulation, not an investment platform.

## Scripts

- `npm run dev` — dev server
- `npm run build` — production build (includes TypeScript check)
- `npm run test` — Vitest (financial engine tests live under `src/lib/allocation-engine`)
- `npm run db:generate` / `npm run db:migrate` / `npm run db:studio` — Prisma

## Phases

Implemented per `docs/Plan.md`: Phase 0 (inspection) and Phase 1 (foundation)
are complete. See git history for per-phase commits.
