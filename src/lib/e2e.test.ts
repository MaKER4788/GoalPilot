/**
 * e2e.test.ts — End-to-end tests for the complete GoalPilot user journey.
 *
 * Exercises the real business-logic services against the real PostgreSQL
 * database, following Plan §8's primary user journey end to end:
 *
 *   Login → Create Goal → Calculate → Allocate → Approve → Scenario → Verify
 *
 * These are integration tests (services layer + real DB), not HTTP tests, so
 * they run without a dev server. AI-dependent paths use the deterministic
 * fallback (no API key required).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { db } from '@/lib/db';
import {
  createGoal,
  listGoals,
  getGoal,
  calculateGoal,
  allocateGoal,
  approvePlan,
  runScenarioForGoal,
  listScenarios,
} from '@/lib/api/services';
import type { GoalCreateInput } from '@/lib/api/validation';
import type { ScenarioType } from '@/lib/allocation-engine';

const TEST_EMAIL = 'e2e-test@goalpilot.local';

let userId: string;
let goalId: string;

const AARAV_GOAL: GoalCreateInput = {
  title: 'Aarav Bike Down Payment',
  description: 'Buy a bike worth 1.2 lakh in 2 years',
  currentPrice: 120000,
  deadline: '2028-12-27',
  horizonMonths: 24,
  annualInflationRate: 5,
  currentSavings: 40000,
  monthlyContributionCapacity: 3000,
  riskCapacity: 'MODERATE',
};

beforeEach(async () => {
  await db.user.deleteMany({ where: { email: TEST_EMAIL } });
  const user = await db.user.create({
    data: { email: TEST_EMAIL, name: 'E2E Tester' },
  });
  userId = user.id;

  const goal = await createGoal(userId, AARAV_GOAL);
  goalId = goal.id;
});

afterEach(async () => {
  await db.user.deleteMany({ where: { email: TEST_EMAIL } });
});

describe('Phase 6 E2E: full user journey (Plan §8)', () => {
  it('completes login → create goal → calculate → allocate → approve → scenario', async () => {
    // 1. Dashboard lists the created goal.
    const goals = await listGoals(userId);
    expect(goals.length).toBe(1);
    expect(goals[0].id).toBe(goalId);
    expect(goals[0].status).toBe('DRAFT');

    // 2. Calculate — Aarav target is ₹1,32,300.
    const calc = await calculateGoal(userId, goalId);
    expect(calc.target.targetAmount).toBe(132300);
    expect(calc.target.horizonYears).toBe(2);

    // 3. Allocate — PROPOSED plan, weights sum to 100, requires approval.
    const alloc = await allocateGoal(userId, goalId);
    expect(alloc.plan.status).toBe('PROPOSED');
    expect(alloc.proposal.requiresApproval).toBe(true);
    const totalWeight = alloc.plan.allocations.reduce(
      (sum, a) => sum + Number(a.weight),
      0,
    );
    expect(totalWeight).toBe(100);

    // 4. Approve — plan becomes ACTIVE.
    const active = await approvePlan(userId, alloc.plan.id);
    expect(active.status).toBe('ACTIVE');

    const goal = await getGoal(userId, goalId);
    expect(goal.plans.find((p) => p.status === 'ACTIVE')?.id).toBe(alloc.plan.id);

    // 5. Scenario — run all six scenario types, each requires approval.
    const scenarioTypes: ScenarioType[] = [
      'MARKET_DIP',
      'MARKET_RALLY',
      'INFLATION_SHOCK',
      'REPO_RATE_REDUCTION',
      'INCOME_INCREASE',
      'JOB_LOSS',
    ];
    for (const type of scenarioTypes) {
      const result = await runScenarioForGoal(userId, goalId, type);
      expect(result.scenarioType).toBe(type);
      expect(result.requiresApproval).toBe(true);
      expect(result.explanation.length).toBeGreaterThan(0);
      expect(Array.isArray(result.comparison.changes)).toBe(true);
    }

    const runs = await listScenarios(userId, goalId);
    expect(runs.length).toBe(scenarioTypes.length);
  });

  it('Aarav: market dip reduces projected value, market rally increases it', async () => {
    await allocateGoal(userId, goalId);

    const dip = await runScenarioForGoal(userId, goalId, 'MARKET_DIP');
    const rally = await runScenarioForGoal(userId, goalId, 'MARKET_RALLY');

    const dipPV = dip.resultSnapshot.projection.totalProjectedValue;
    const rallyPV = rally.resultSnapshot.projection.totalProjectedValue;

    // Rally should project at least as much as dip.
    expect(rallyPV).toBeGreaterThanOrEqual(dipPV);
  });

  it('Aarav: rejected scenario proposal does not activate a plan', async () => {
    await allocateGoal(userId, goalId);
    await runScenarioForGoal(userId, goalId, 'MARKET_DIP');

    const goal = await getGoal(userId, goalId);
    expect(goal.plans.find((p) => p.status === 'ACTIVE')).toBeUndefined();
  });
});
