# GoalPilot

AI-powered, goal-based financial planning and simulation MVP for first-time earners.

GoalPilot helps users plan financial goals (6–36 months) with inflation-adjusted targets, deterministic feasibility analysis, asset-class allocation proposals, scenario simulation, and optional AI explanations — all behind a secure session-based auth system.

**No real money transfers, bank integrations, or investment execution** (MVP scope).

---

## What it does

| Feature | Description |
|---------|-------------|
| **Goal planning** | Create financial goals with target amount, deadline, inflation rate, current savings, and monthly contribution capacity. |
| **Inflation-adjusted targets** | Future target value is computed with annual compounding over the goal horizon. |
| **Feasibility engine** | Calculates projected value, monthly contribution required, and shortfall/surplus using end-of-month ordinary annuity math with round-to-nearest-paise precision. |
| **Deterministic allocation** | Proposes asset-class weights (Savings / Debt / Equity / Gold) based on risk capacity (Low / Moderate / High) and goal horizon. |
| **Scenario simulation** | Simulates market dip, market rally, inflation shock, repo rate change, income increase, and job loss against your plan. |
| **Versioned plans** | Each goal can have multiple plan versions; only one plan can be active at a time. |
| **Approval workflow** | No plan becomes active without explicit user approval (approve/reject). |
| **Contribution tracking** | Record contributions against goals with amounts, dates, and notes. |
| **AI explanations (optional)** | LLM-powered interpretation of goals, plans, and scenarios. Falls back to deterministic explanations when no API key is configured. AI never calculates projections or sets allocations. |
| **Audit trail** | Every significant action (plan proposed, approved, rejected, scenario run) is logged with user, goal, event type, and metadata. |

---

## Tech stack

- **Framework**: Next.js 16.5.3 (App Router), TypeScript strict mode
- **Styling**: Tailwind CSS v4, Recharts (charts), lucide-react (icons), clsx + tailwind-merge
- **Database**: PostgreSQL 15 + Prisma Client 7 (via `@prisma/adapter-pg`)
- **Validation**: Zod v4
- **Testing**: Vitest + Vite (unit, integration, and end-to-end)
- **Auth**: JWT httpOnly session cookie (`goalpilot_session`, 7-day expiry)
- **AI**: Shared LLM client supporting Google Gemini (`GOOGLE_API_KEY` / `GEMINI_API_KEY`) and Anthropic (`ANTHROPIC_API_KEY`), with deterministic fallback

---

## Project structure

```
GoalPilot/
├── prisma/
│   ├── schema.prisma          # Prisma data model (9 models)
│   └── migrations/            # Database migrations
├── src/
│   ├── app/                   # Next.js App Router pages & API routes
│   │   ├── page.tsx           # Landing page (demo login)
│   │   ├── login/             # Login page
│   │   ├── dashboard/         # Goal overview dashboard
│   │   ├── goals/new/         # Create a new goal
│   │   ├── goals/[id]/        # Goal detail view
│   │   ├── goals/[id]/allocate/   # Asset allocation
│   │   ├── goals/[id]/scenarios/  # Scenario simulation
│   │   └── api/               # API routes (goals, plans, AI, auth)
│   ├── lib/
│   │   ├── allocation-engine/ # Deterministic financial calculations
│   │   │   ├── projection-engine.ts
│   │   │   ├── contribution-calculator.ts
│   │   │   ├── feasibility-engine.ts
│   │   │   ├── allocation-rules.ts
│   │   │   ├── risk-constraints.ts
│   │   │   ├── scenario-engine.ts
│   │   │   ├── target-calculator.ts
│   │   │   ├── money.ts
│   │   │   ├── constants.ts
│   │   │   └── types.ts
│   │   ├── api/               # Service layer, auth wrappers, validation
│   │   ├── ai/                # LLM client, interpreters, prompts, schemas
│   │   ├── db.ts              # PrismaClient singleton
│   │   ├── auth.ts            # Session / JWT helpers
│   │   ├── session.ts         # Cookie session management
│   │   ├── format.ts          # Currency / number formatting
│   │   ├── e2e.test.ts        # End-to-end test suite
│   │   └── ...tests
│   └── middleware.ts          # Route protection for /dashboard and /goals
├── .env.example               # Environment variable template
├── prisma.config.ts           # Prisma client generation config
└── package.json
```

---

## Prerequisites

- **Node.js 20+**
- **Docker** (for PostgreSQL) or a running PostgreSQL 15 instance
- **npm** (comes with Node.js)

---

## Quick start

```bash
# 1. Clone and enter the project
cd GoalPilot

# 2. Install dependencies
npm install

# 3. Generate the Prisma client
npm run db:generate

# 4. Start PostgreSQL (Docker Compose)
docker compose up -d

# 5. Set up environment variables
cp .env.example .env
# Edit .env if needed (DATABASE_URL, JWT_SECRET, NEXT_PUBLIC_APP_URL)
# DATABASE_URL and JWT_SECRET are pre-filled with local dev values

# 6. Run the dev server
npm run dev

# Open http://localhost:3000
# Use "Demo login" on the landing page to enter as a demo user.
```

### Demo login

The landing page includes a **Demo login** button that creates/authenticates a demo user so you can explore the full flow without registering.

---

## Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Start the dev server (Turbopack) |
| `npm run build` | Production build (runs `prisma7 generate` first via `prebuild`) |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm test` | Run the Vitest test suite (unit + integration + E2E) |
| `npm run db:generate` | Generate Prisma Client from schema |
| `npm run db:migrate` | Create and apply Prisma migrations |
| `npm run db:studio` | Open Prisma Studio (visual DB browser) |

---

## Database

The schema lives in `prisma/schema.prisma` with 9 models:

| Model | Purpose |
|-------|---------|
| `User` | Registered users (email, name) |
| `Goal` | Financial goals with targets, deadlines, inflation, risk capacity |
| `Plan` | Versioned plans per goal (PROPOSED / ACTIVE / REJECTED / DRAFT) |
| `Allocation` | Asset-class weights within a plan |
| `Contribution` | Recorded contributions against goals |
| `ScenarioRun` | Saved scenario simulations with input/output snapshots |
| `Approval` | User approve/reject decisions on plans |
| `AuditEvent` | Immutable audit log of system actions |
| `AIInteraction` | Logged AI interpretation requests and responses |

All IDs are UUIDs. Money is stored as `Decimal` columns to avoid floating-point errors.

```bash
# Create and apply migrations
npm run db:migrate

# Open Prisma Studio
npm run db:studio
```

---

## AI integration (optional)

AI is a **separate service layer** and never calculates financial projections or sets allocations. It only:

- Interprets user goals into structured fields (for user confirmation)
- Explains plan outputs (feasibility, allocation, projections)
- Interprets scenario results

Set one of these in `.env` to enable real LLM explanations:

```env
ANTHROPIC_API_KEY="your-anthropic-api-key"
# or
GOOGLE_API_KEY="your-google-generative-ai-key"
# GEMINI_API_KEY is also accepted as an alias
```

When no key is set, **deterministic fallback explanations** are used — the app works fully offline for all core financial calculations.

---

## Testing

```bash
npm test
```

Includes:

- **Unit tests** for the financial engine (26 tests, including the mandatory Aarav sample case: target ₹1,32,300 = 120000 × 1.05²)
- **Integration tests** for all API services against the real PostgreSQL database
- **End-to-end tests** for the full user journey (login → create goal → calculate → allocate → approve → scenario)

All six Aarav scenario types are covered: market dip, market rally, inflation shock, repo rate reduction, income increase, job loss.

---

## Deployment

### Prerequisites

Set these environment variables in your deployment platform:

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | Production PostgreSQL connection string |
| `JWT_SECRET` | Yes | Strong secret for session signing (not the dev default) |
| `NEXT_PUBLIC_APP_URL` | Yes | Your production app URL |
| `ANTHROPIC_API_KEY` | No | Enable Anthropic AI explanations |
| `GOOGLE_API_KEY` / `GEMINI_API_KEY` | No | Enable Google Gemini AI explanations |

### Build

```bash
npm run build
npm run start
```

The `prebuild` script automatically runs `prisma7 generate` before `next build`, so the Prisma Client is always generated from the schema.

### Vercel

1. Connect your repository to Vercel
2. Set the **Production Branch** to the branch you want to deploy from
3. Set **Root Directory** to `.` (repo root)
4. Add the production environment variables listed above
5. Trigger a deployment

Deployable to Vercel, Docker, or any Node.js host.

---

## Project phases

Built per `docs/Plan.md`:

1. **Phase 1 — Foundation** (Prisma, PostgreSQL, demo auth)
2. **Phase 2 — Financial Engine** (deterministic calculations, 26 unit tests)
3. **Phase 3 — Backend APIs** (goal CRUD, calculate, allocate, scenarios, approvals, AI)
4. **Phase 4 — Frontend** (dashboard, goal creation, allocation, scenarios, approval)
5. **Phase 5 — AI Integration** (goal interpretation, plan explanation, scenario interpretation)
6. **Phase 6 — Testing and Deployment** (this phase)

---

## Security notes

- Session cookies are `httpOnly`, secure in production, with a 7-day expiry
- Auth is derived from the session cookie only — no tokens in localStorage
- Middleware protects `/dashboard` and `/goals` prefixes
- `.env` files are gitignored — never commit real secrets
- `JWT_SECRET` dev default must be changed in production
- AI never calculates financial projections or sets allocations
- All financial math uses Decimal columns and round-to-nearest-paise rounding

---

## License

Private project — all rights reserved.