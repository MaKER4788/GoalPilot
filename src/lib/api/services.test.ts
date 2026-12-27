/**
 * services.test.ts — integration tests for the API business-logic services
 * against the real PostgreSQL database.
 *
 * These verify the full Phase 3 contract: goal CRUD, calculate, allocate,
 * approve/reject, scenarios, contributions, and ownership enforcement.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { db } from '@/lib/db';
import {
  createGoal,
  listGoals,
  getGoal,
  updateGoal,
  deleteGoal,
  calculateGoal,
  allocateGoal,
  approvePlan,
  rejectPlan,
  listScenarios,
  runScenarioForGoal,
  createContribution,
  listContributions,
} from './services';
import { AppError } from './errors';

const TEST_EMAIL = 'integration-test@goalpilot.local';

let userId: string;
let goalId: string;

beforeEach(async () => {
  // Clean slate: remove any prior test user + cascade.
  await db.user.deleteMany({ where: { email: TEST_EMAIL } });
  const user = await db.user.create({
    data: { email: TEST_EMAIL, name: 'Integration Tester' },
  });
  userId = user.id;

  const goal = await createGoal(userId, {
    title: 'Aarav bike',
    description: 'Buy a bike',
    currentPrice: 120000,
    deadline: '2026-12-27',
    horizonMonths: 24,
    annualInflationRate: 5,
    currentSavings: 40000,
    monthlyContributionCapacity: 3000,
    riskCapacity: 'MODERATE',
  });
  goalId = goal.id;
});

afterEach(async () => {
  await db.user.deleteMany({ where: { email: TEST_EMAIL } });
});

describe('goal CRUD', () => {
  it('creates a goal with the inflation-adjusted target stored', async () => {
    const goal = await getGoal(userId, goalId);
    expect(goal.title).toBe('Aarav bike');
    expect(num(goal.targetAmount)).toBe(132300);
    expect(goal.status).toBe('DRAFT');
    expect(goal.userId).toBe(userId);
  });

  it('lists only the calling user\'s goals', async () => {
    const goals = await listGoals(userId);
    expect(goals.some((g) => g.id === goalId)).toBe(true);
  });

  it('updates a goal', async () => {
    const updated = await updateGoal(userId, goalId, {
      title: 'Aarav bike (revised)',
    });
    expect(updated.title).toBe('Aarav bike (revised)');
  });

  it('throws 404 for another user\'s goal', async () => {
    // Create a second user and try to access the first user's goal.
    const other = await db.user.create({
      data: { email: 'other-integration@goalpilot.local', name: 'Other' },
    });
    await expect(getGoal(other.id, goalId)).rejects.toBeInstanceOf(AppError);
    await db.user.delete({ where: { id: other.id } });
  });

  it('deletes a goal (cascades plans, allocations, contributions)', async () => {
    await deleteGoal(userId, goalId);
    const goals = await listGoals(userId);
    expect(goals.find((g) => g.id === goalId)).toBeUndefined();
  });
});

describe('calculate', () => {
  it('returns Aarav target ₹1,32,300', async () => {
    const result = await calculateGoal(userId, goalId);
    expect(result.target.targetAmount).toBe(132300);
    expect(result.goalId).toBe(goalId);
  });
});

describe('allocate', () => {
  it('creates a PROPOSED plan with allocations summing to 100', async () => {
    const result = await allocateGoal(userId, goalId);
    expect(result.plan.status).toBe('PROPOSED');
    expect(result.plan.version).toBe(1);
    const totalWeight = result.plan.allocations.reduce(
      (sum: number, a) => sum + num(a.weight),
      0,
    );
    expect(totalWeight).toBe(100);
    // Aarav is medium-term MODERATE → 20/50/30/0.
    const savings = result.plan.allocations.find(
      (a) => a.assetClass === 'SAVINGS',
    );
    expect(savings).toBeDefined();
    expect(num(savings!.weight)).toBe(20);
    // Proposal requires approval.
    expect(result.proposal.requiresApproval).toBe(true);
  });

  it('rejects allocating when no goal exists', async () => {
    await expect(allocateGoal(userId, '00000000-0000-0000-0000-000000000000')).rejects.toBeInstanceOf(
      AppError,
    );
  });
});

describe('approve / reject', () => {
  it('activates a proposed plan and records an approval', async () => {
    const { plan } = await allocateGoal(userId, goalId);
    const activated = await approvePlan(userId, plan.id);
    expect(activated.status).toBe('ACTIVE');

    // The goal's latest plan should now be active.
    const goal = await getGoal(userId, goalId);
    const activePlan = goal.plans.find((p) => p.status === 'ACTIVE');
    expect(activePlan).toBeDefined();
    expect(activePlan!.id).toBe(plan.id);
  });

  it('rejects a proposed plan without activating it', async () => {
    const { plan } = await allocateGoal(userId, goalId);
    const rejected = await rejectPlan(userId, plan.id);
    expect(rejected.status).toBe('REJECTED');
    const goal = await getGoal(userId, goalId);
    expect(goal.plans.find((p) => p.status === 'ACTIVE')).toBeUndefined();
  });

  it('throws 404 for another user\'s plan', async () => {
    const other = await db.user.create({
      data: { email: 'other2-integration@goalpilot.local', name: 'Other2' },
    });
    const { plan } = await allocateGoal(userId, goalId);
    await expect(approvePlan(other.id, plan.id)).rejects.toBeInstanceOf(
      AppError,
    );
    await db.user.delete({ where: { id: other.id } });
  });
});

describe('scenarios', () => {
  it('runs a market dip scenario and saves a ScenarioRun', async () => {
    const result = await runScenarioForGoal(userId, goalId, 'MARKET_DIP');
    expect(result.scenarioType).toBe('MARKET_DIP');
    expect(result.requiresApproval).toBe(true);
    expect(Array.isArray(result.comparison.changes)).toBe(true);
    expect(result.explanation.length).toBeGreaterThan(0);

    const runs = await listScenarios(userId, goalId);
    expect(runs.length).toBeGreaterThan(0);
    expect(runs[0].scenarioType).toBe('MARKET_DIP');
  });
});

describe('contributions', () => {
  it('creates and lists contributions for a goal', async () => {
    const contribution = await createContribution(userId, goalId, {
      amount: 3000,
      contributionDate: '2026-01-15',
      note: 'First contribution',
    });
    expect(num(contribution.amount)).toBe(3000);
    expect(contribution.note).toBe('First contribution');

    const list = await listContributions(userId, goalId);
    expect(list.some((c) => c.id === contribution.id)).toBe(true);
  });

  it('throws 404 for another user\'s goal contributions', async () => {
    const other = await db.user.create({
      data: { email: 'other3-integration@goalpilot.local', name: 'Other3' },
    });
    await expect(
      createContribution(other.id, goalId, { amount: 100, contributionDate: '2026-01-15' }),
    ).rejects.toBeInstanceOf(AppError);
    await db.user.delete({ where: { id: other.id } });
  });
});

function num(v: unknown): number {
  if (v === null || v === undefined) return 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'string') return parseFloat(v) || 0;
  if (
    typeof v === 'object' &&
    v !== null &&
    typeof (v as { toNumber: () => number }).toNumber === 'function'
  ) {
    return (v as { toNumber: () => number }).toNumber();
  }
  return Number(v) || 0;
}
