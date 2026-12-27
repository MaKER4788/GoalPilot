# GOALPILOT — MASTER ENGINEERING SPECIFICATION
## PRD + SRS + SYSTEM ARCHITECTURE + DATABASE SCHEMA + API CONTRACTS + APP FLOW + IMPLEMENTATION PLAN

**Role:** Act as a Senior Full-Stack Engineer, Software Architect and AI Engineer.

**Objective:** Build a functional MVP of GoalPilot, an AI-powered, goal-based financial planning and simulation web application.

Do not merely generate documentation or mockups. Implement the working application, including frontend, backend, database, financial calculation engine, scenario simulator and AI integration.

---

# 1. PROJECT REQUIREMENTS DOCUMENT (PRD)

## 1.1 Product Vision

GoalPilot helps young first-time earners plan and track financial goals with specific target amounts and deadlines.

The product must:
- Understand a user's financial goal.
- Calculate an inflation-adjusted target.
- Evaluate whether the goal is financially feasible.
- Generate explainable asset-class allocation simulations.
- Recalculate plans when economic or personal circumstances change.
- Explain proposed changes using AI.
- Require explicit user approval before accepting a proposed plan.

This is a financial planning simulation MVP. Do not implement real investment execution or money transfers.

## 1.2 Target Users

- Age: 21–28.
- First 0–3 years of earning.
- Beginner-level financial knowledge.
- Goals between 6 and 36 months.

Examples: buying a bike, laptop, funding education or planning travel.

## 1.3 Core Product Modules

1. Authentication / Demo User
2. Goal Creation
3. Natural Language Goal Interpretation
4. Inflation-Adjusted Target Calculator
5. Financial Feasibility Engine
6. Allocation Engine
7. Scenario Simulation Engine
8. AI Explanation Layer
9. Plan Approval Workflow
10. Goal Dashboard
11. Contribution Tracking
12. Plan and Scenario History

## 1.4 MVP Priorities

### P0 — Mandatory
- Goal creation and editing.
- Goal dashboard.
- Financial calculation engine.
- Feasibility calculation.
- Allocation proposal generation.
- At least three scenario simulations.
- AI explanation of engine outputs.
- Approval and rejection workflow.
- Persistent database storage.
- Aarav sample case.
- Automated tests.

### P1 — If time permits
- Multiple goals.
- Goal comparison.
- Additional scenario types.
- Exportable goal report.

### Out of scope
- Real bank integrations.
- Real investment execution.
- Payment gateway.
- Stock or mutual fund selection.
- Automated money movement.
- Production-grade regulated investment advisory.

---

# 2. SOFTWARE REQUIREMENTS SPECIFICATION (SRS)

## 2.1 Functional Requirements

Implement the following requirements:

| ID | Requirement |
|---|---|
| FR-01 | User can access the application through authentication or demo mode. |
| FR-02 | User can create a financial goal. |
| FR-03 | User can enter target price, deadline, savings and monthly capacity. |
| FR-04 | System calculates inflation-adjusted target amount. |
| FR-05 | System calculates projected future value. |
| FR-06 | System identifies surplus or shortfall. |
| FR-07 | System generates allocation proposals using deterministic rules. |
| FR-08 | System supports economic and income scenario simulations. |
| FR-09 | AI explains calculation results. |
| FR-10 | User can approve or reject a proposed plan. |
| FR-11 | System maintains versioned plan history. |
| FR-12 | Dashboard shows goal progress and projected status. |
| FR-13 | User can record contributions. |
| FR-14 | System records scenario and approval history. |

## 2.2 Non-functional Requirements

- Type safety across frontend and backend.
- Input validation on all API endpoints.
- Financial calculations must be deterministic.
- AI availability must not affect core financial calculations.
- Database transactions for approval and plan activation.
- Error handling and useful error messages.
- Responsive UI.
- No secrets exposed to frontend.
- Automated unit and integration tests.
- Financial assumptions must be visible to users.

## 2.3 Business Rules

1. AI must never independently calculate financial projections.
2. AI cannot directly set or modify allocation percentages.
3. Allocation percentages must total 100%.
4. All allocation candidates must pass risk and product constraints.
5. A shortfall must not automatically trigger higher-risk allocations.
6. Every proposal must include explanation/reason codes.
7. User approval is mandatory before a proposed plan becomes active.
8. Rejected proposals must not replace the active plan.
9. Previous plans and scenario results must remain auditable.
10. Never promise returns or guaranteed goal achievement.

---

# 3. SYSTEM ARCHITECTURE

Use modular architecture with clear separation of concerns.

## 3.1 Technology Stack

- Frontend: Next.js App Router + TypeScript.
- Styling: Tailwind CSS.
- Backend: Next.js Route Handlers.
- Database: PostgreSQL.
- ORM: Prisma.
- Financial Engine: Pure TypeScript modules.
- Validation: Zod.
- Charts: Recharts.
- AI: LLM API through a server-side service.
- Deployment: Vercel.

Do not introduce microservices for the MVP.

## 3.2 Architecture Layers

### Presentation Layer
Responsible for:
- Goal creation UI.
- Dashboard.
- Allocation charts.
- Scenario simulator.
- Approval interface.

### API Layer
Responsible for:
- Authentication checks.
- Input validation.
- Calling business services.
- Returning structured responses.

### Business Logic Layer
Responsible for:
- Goal management.
- Financial calculations.
- Allocation rules.
- Scenario simulation.
- Approval workflow.

### AI Layer
Responsible for:
- Natural language goal interpretation.
- Explaining structured engine outputs.
- Converting user queries into validated scenario requests.

### Persistence Layer
Responsible for:
- Users.
- Goals.
- Plans.
- Allocations.
- Contributions.
- Scenarios.
- Approvals.
- Audit events.

---

# 4. FINANCIAL ENGINE SPECIFICATION

Create an isolated module:

`src/lib/allocation-engine/`

Suggested modules:

```text
allocation-engine/
├── types.ts
├── constants.ts
├── target-calculator.ts
├── projection-engine.ts
├── feasibility-engine.ts
├── allocation-rules.ts
├── risk-constraints.ts
├── scenario-engine.ts
├── contribution-calculator.ts
├── explanation-builder.ts
└── index.ts
```

## 4.1 Input Contract

```ts
type GoalInput = {
  currentPrice: number;
  deadline: string;
  horizonMonths: number;
  currentSavings: number;
  monthlyContributionCapacity: number;
  annualInflationRate: number;
  riskCapacity: "LOW" | "MODERATE" | "HIGH";
};
```

## 4.2 Target Calculator

Formula:

`Future Target = Current Price × (1 + Annual Inflation Rate)^Years`

Requirements:
- Validate all inputs.
- Support fractional years if required.
- Return target amount and assumptions.
- Avoid floating-point currency errors; use a decimal-safe approach or integer paise for monetary calculations.

## 4.3 Projection Engine

Calculate:
- Future value of existing savings.
- Future value of recurring contributions.
- Total projected value.
- Surplus or shortfall.

Important:
- Follow the problem statement's annual compounding assumption.
- Define the exact timing of monthly contributions.
- Document the conversion method when annual returns are used with monthly contributions.
- Do not silently mix annual effective and nominal monthly rates.
- Keep all calculation conventions explicit and tested.
- Taxes, fees and exit loads are excluded in the competition simulation, and this must be disclosed.

## 4.4 Feasibility Engine

Return:

```ts
type FeasibilityResult = {
  targetAmount: number;
  projectedValue: number;
  surplus: number;
  shortfall: number;
  requiredMonthlyContribution?: number;
  isFeasible: boolean;
  assumptions: Record<string, unknown>;
};
```

Evaluate candidate scenarios without automatically increasing risk to close a shortfall.

## 4.5 Allocation Rules

Use deterministic allocation policies.

Asset classes for MVP:
- Savings
- Debt
- Equity
- Gold (optional)

Do not hardcode an allocation as universally suitable.

Define configurable policy templates and constraints. The rules must consider:
- User risk capacity.
- Goal horizon.
- Target shortfall.
- Time remaining.
- Capital-preservation requirements.

Every allocation proposal must contain:
- Asset class weights.
- Rationale.
- Expected assumptions.
- Risk limitations.
- Reason codes.
- User approval requirement.

These are hypothetical educational simulations, not personal investment recommendations.

## 4.6 Scenario Engine

Support at least these scenarios:

1. Market dip: equity falls 15%.
2. Market rally: equity rises 25%.
3. Inflation shock: inflation increases to 10%.
4. Repo rate reduction: 0.5 percentage-point reduction.
5. Income increase: salary increases by 20%.
6. Job loss: contributions pause for two months.

Each scenario must:
- Take an existing plan snapshot.
- Apply the scenario event.
- Recalculate target/projections where applicable.
- Generate updated feasibility results.
- Generate a proposed allocation if justified by rules.
- Compare previous and updated results.
- Return an explanation payload.
- Require user approval for proposed plan changes.

Do not treat a repo rate change as an automatic identical reduction in every debt product's return. Model it as an explicitly declared assumption.

---

# 5. DATABASE SCHEMA

Use PostgreSQL + Prisma.

Create these entities:

## User
- id: UUID
- email: unique
- name
- createdAt
- updatedAt

## Goal
- id: UUID
- userId: foreign key
- title
- description
- currentPrice
- targetAmount
- deadline
- horizonMonths
- annualInflationRate
- currentSavings
- monthlyContributionCapacity
- riskCapacity
- status
- createdAt
- updatedAt

## Plan
- id: UUID
- goalId: foreign key
- version
- monthlyContribution
- projectedValue
- shortfall
- assumptions: JSON
- status
- createdAt

## Allocation
- id: UUID
- planId: foreign key
- assetClass
- weight

## Contribution
- id: UUID
- goalId: foreign key
- amount
- contributionDate
- note

## ScenarioRun
- id: UUID
- goalId: foreign key
- scenarioType
- inputSnapshot: JSON
- resultSnapshot: JSON
- createdAt

## Approval
- id: UUID
- planId: foreign key
- userId: foreign key
- decision
- decidedAt

## AuditEvent
- id: UUID
- userId: foreign key
- goalId: optional foreign key
- eventType
- metadata: JSON
- createdAt

## AIInteraction
- id: UUID
- userId: foreign key
- interactionType
- inputData: JSON
- outputData: JSON
- createdAt

Database requirements:
- Foreign key constraints.
- Index userId and goalId.
- Unique plan version per goal.
- Validate allocation weights at the application layer and through suitable database constraints.
- Preserve immutable historical snapshots.
- Use database transactions when activating an approved plan.

---

# 6. API CONTRACTS

Implement the following endpoints:

```text
POST   /api/goals
GET    /api/goals
GET    /api/goals/:id
PATCH  /api/goals/:id
DELETE /api/goals/:id

POST   /api/goals/:id/calculate
POST   /api/goals/:id/allocate

POST   /api/goals/:id/scenarios
GET    /api/goals/:id/scenarios

POST   /api/plans/:id/approve
POST   /api/plans/:id/reject

POST   /api/ai/interpret-goal
POST   /api/ai/explain-plan

POST   /api/goals/:id/contributions
GET    /api/goals/:id/contributions
```

For each endpoint:
- Define Zod request validation.
- Define response types.
- Implement authentication/ownership checks.
- Return consistent error structures.
- Handle unexpected failures.
- Add integration tests.

Never trust user-supplied user IDs for authorisation. Derive identity from the authenticated session.

---

# 7. AI INTEGRATION SPECIFICATION

AI must be a separate service.

Suggested location:

`src/lib/ai/`

Files:
- `goal-interpreter.ts`
- `plan-explainer.ts`
- `scenario-interpreter.ts`
- `schemas.ts`
- `prompts.ts`

## Goal Interpreter

Input:
Natural-language goal.

Example:
"I want to buy a bike worth 1.2 lakh in two years."

Output:
Validated structured goal fields.

The user must confirm extracted values before saving.

## Plan Explainer

Input:
Structured calculation and allocation results from the financial engine.

Output:
- What changed?
- Why did it change?
- What is the shortfall/surplus?
- What are the trade-offs?
- What options can the user consider?

AI must not invent missing financial values.

Use structured output validation. If the AI API fails, display a deterministic fallback explanation.

---

# 8. APPLICATION FLOW

Implement this exact primary user journey:

```text
Landing Page
    ↓
Sign In / Demo
    ↓
Dashboard
    ↓
Create Goal
    ↓
Enter Goal Information
    ↓
AI Goal Interpretation (optional)
    ↓
User Confirms Goal
    ↓
Target Calculator
    ↓
Feasibility Engine
    ↓
Allocation Proposal
    ↓
Allocation Review
    ↓
User Approves / Rejects
    ↓
Goal Dashboard
    ↓
Scenario Simulator
    ↓
Updated Proposal
    ↓
User Approval
    ↓
Versioned Goal Tracking
```

## Required Screens

1. Landing page.
2. Authentication/demo page.
3. Dashboard.
4. Goal creation page.
5. Goal details page.
6. Allocation proposal page.
7. Scenario simulation page.
8. Approval/rejection page.
9. Plan history page.

All screens must be connected to actual backend functionality. Do not use hardcoded dashboard values except clearly labelled demo data.

---

# 9. IMPLEMENTATION PLAN

Work in sequential phases.

## Phase 0 — Repository Inspection

Before changing anything:
- Inspect the existing repository.
- Identify framework, dependencies and current architecture.
- Inspect existing database configuration.
- Identify existing features that can be reused.
- Check environment variables and deployment setup.
- Identify blockers.

Do not overwrite working code without understanding it.

Provide a concise repository assessment and proposed file changes.

## Phase 1 — Foundation
- Configure project structure.
- Configure Prisma and PostgreSQL.
- Create database schema.
- Configure Zod.
- Create shared TypeScript types.
- Verify migrations.

Acceptance: application runs and database connection works.

## Phase 2 — Financial Engine
- Implement target calculator.
- Implement projection engine.
- Implement feasibility engine.
- Implement allocation rules.
- Implement risk constraints.
- Write unit tests.

Acceptance: all financial calculations pass tests, including Aarav's sample case.

## Phase 3 — Backend APIs
- Goal CRUD.
- Calculation endpoint.
- Allocation endpoint.
- Scenario endpoint.
- Approval endpoints.
- Integration tests.

Acceptance: APIs work against the actual database.

## Phase 4 — Frontend
- Dashboard.
- Goal creation.
- Goal details.
- Allocation visualisation.
- Scenario simulator.
- Approval workflow.
- History.

Acceptance: complete user journey works.

## Phase 5 — AI Integration
- Goal interpretation.
- Plan explanation.
- Scenario interpretation.
- Structured output validation.
- Fallback behaviour.

Acceptance: AI explains actual engine outputs and cannot override calculation results.

## Phase 6 — Testing and Deployment
- Unit tests.
- API integration tests.
- End-to-end tests.
- Aarav sample case.
- Responsive UI testing.
- Environment configuration.
- Deployment.

Acceptance: public demo works without requiring the evaluator to configure anything.

---

# 10. MANDATORY TEST CASE: AARAV

Use this exact competition sample:

```text
Name: Aarav
Age: 23
City: Indore
Monthly salary: ₹35,000
Current savings: ₹40,000
Monthly contribution capacity: ₹3,000
Current bike price: ₹1,20,000
Deadline: 24 months
Annual inflation: 5%
Savings annual return assumption: 3%
Debt mutual fund annual return assumption: 7%
Equity: market-dependent
Emergency fund: separate
```

Expected inflation-adjusted target:

₹1,32,300.

Test the engine against:
- Savings-only case.
- Debt-only case.
- At least one mixed allocation candidate.
- Market dip.
- Market rally.
- Inflation shock.

The output must clearly disclose assumptions and calculation conventions. Do not hardcode the expected result into the engine.

---

# 11. ENGINEERING WORKING RULES

Follow these rules throughout development:

1. Work phase by phase.
2. Do not skip phases.
3. Do not implement multiple unrelated phases simultaneously.
4. Before coding a phase, explain its intended changes.
5. After coding, run relevant tests and report results.
6. Do not claim a feature works unless it has been tested.
7. Do not silently change the selected database or technology stack.
8. If a dependency or infrastructure blocker occurs, stop and report it before changing architecture.
9. Do not use mock data as a substitute for backend functionality.
10. Keep the financial engine independent of the AI service.
11. Do not put business logic inside React components or API route handlers.
12. Use small, reviewable changes and meaningful Git commits after each completed phase.
13. Keep README and `.env.example` updated.
14. Never commit API keys, passwords or secrets.
15. Do not deploy until the relevant tests pass.

## Required response after every phase

Return:

- Phase completed.
- Files created.
- Files modified.
- Database changes.
- APIs implemented.
- Tests executed.
- Test results.
- Known issues.
- Next phase.

---

# 12. FIRST ACTION

Do not immediately start generating the entire application.

Start with **Phase 0 — Repository Inspection**.

Inspect the existing codebase and report:

1. Current project architecture.
2. Existing dependencies.
3. Current database status.
4. Existing reusable components.
5. Missing dependencies.
6. Potential blockers.
7. Exact implementation sequence.
8. Files that will be created or modified in Phase 1.

Wait for confirmation before making major architectural changes.

**Final objective:** A working, testable GoalPilot MVP with a deterministic financial engine, explainable allocation proposals, scenario simulation, AI assistance, persistent data and a complete approval-based user journey.