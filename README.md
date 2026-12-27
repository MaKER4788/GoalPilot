# GoalPilot

AI-powered, goal-based financial planning and simulation MVP for first-time earners.

## What it does

GoalPilot helps users plan financial goals (6–36 months) with:
- Inflation-adjusted target calculation
- Financial feasibility engine (surplus/shortfall)
- Deterministic asset-class allocation proposals (Savings/Debt/Equity/Gold)
- Scenario simulation (market dip/rally, inflation shock, repo rate, income change, job loss)
- AI explanation of engine outputs (optional; deterministic fallback when no LLM key)
- User approval workflow — no plan activates without explicit user consent
- Contribution tracking and versioned plan history

No real money transfers, bank integrations, or investment execution (MVP scope).

## Tech stack

- Next.js 16.5.3 App Router, TypeScript strict
- Tailwind CSS v4, Recharts, lucide-react
- PostgreSQL 15 + Prisma Client 7 (via `@prisma/adapter-pg`)
- Zod v4 validation, Vitest + Vite
- JWT httpOnly session cookie (`goalpilot_session`, 7 days)

## Prerequisites

- Node.js 20+
- Docker (for PostgreSQL) or a running Postgres 15 instance

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Generate Prisma client
npm run db:generate

# 3. Start PostgreSQL (Docker Compose)
docker compose up -d

# 4. Copy env and review
cp .env.example .env
# (DATABASE_URL and JWT_SECRET are pre-filled with local dev values)

# 5. Run the dev server
npm run dev

# Open http://localhost:3000
# Use "Demo login" on the landing page to enter as a demo user.
```

## Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Start dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | ESLint |
| `npm test` | Vitest (unit + integration + E2E) |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:migrate` | Run Prisma migrations |
| `npm run db:studio` | Open Prisma Studio |

## Database

The schema lives in `prisma/schema.prisma` (9 models: User, Goal, Plan, Allocation, Contribution, ScenarioRun, Approval, AuditEvent, AIInteraction).

```bash
npm run db:migrate   # create/apply migrations
npm run db:studio    # visual DB browser
```

## AI integration (optional)

AI is a separate service and never calculates financial projections or sets
allocations. It only explains engine outputs or suggests goal fields the user
must confirm.

Set one of these in `.env` to enable real LLM explanations:

```env
GOOGLE_API_KEY="your-google-key"
# or
ANTHROPIC_API_KEY="your-anthropic-key"
```

When no key is set, deterministic fallback explanations are used — the app
works fully offline for core financial calculations.

## Testing

```bash
npm test
```

Includes:
- Unit tests for the financial engine (including the mandatory Aarav sample case: target ₹1,32,300)
- Integration tests for all API services against the real database
- End-to-end tests for the full user journey (login → create → calculate → allocate → approve → scenario)

All six Aarav scenario types are covered (market dip, rally, inflation shock, repo rate, income increase, job loss).

## Deployment

The app builds to a standalone Next.js deployment:

```bash
npm run build
npm run start
```

Deployable to Vercel, Docker, or any Node.js host. Provide `DATABASE_URL`,
`JWT_SECRET`, and `NEXT_PUBLIC_APP_URL` in the deployment environment.

## Project phases

Built per `docs/Plan.md`:
1. Phase 1 — Foundation (Prisma, PostgreSQL, demo auth)
2. Phase 2 — Financial Engine (deterministic calculations, 26 unit tests)
3. Phase 3 — Backend APIs (goal CRUD, calculate, allocate, scenarios, approvals, AI)
4. Phase 4 — Frontend (dashboard, goal creation, allocation, scenarios, approval)
5. Phase 5 — AI Integration (goal interpretation, plan explanation, scenario interpretation)
6. Phase 6 — Testing and Deployment (this phase)
