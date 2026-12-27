/**
 * services.ts — business-logic services for the GoalPilot API.
 *
 * All services derive identity from the authenticated session (userId passed
 * in by withAuth) and enforce ownership on every read/write. The financial
 * engine (src/lib/allocation-engine) does the calculations; these services
 * only orchestrate persistence and call the engine.
 */

import { db } from '@/lib/db';
import type { Prisma } from '@prisma/client';
import {
  calculateTarget,
  projectValue,
  evaluateFeasibility,
  proposeAllocation,
  runScenario,
  defaultScenarioInput,
  defaultReturnAssumptions,
} from '@/lib/allocation-engine';
import type {
  GoalInput,
  AllocationWeight,
  AssetClass,
  RiskCapacity,
  ScenarioType,
  PlanSnapshot,
} from '@/lib/allocation-engine';
import { AppError } from './errors';
import type {
  GoalCreateInput,
  GoalUpdateInput,
  ContributionCreateInput,
} from './validation';

/** Coerce a stored Decimal/number/string to a plain JS number. */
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

function mapGoalToInput(goal: Record<string, unknown>): GoalInput {
  return {
    currentPrice: num(goal.currentPrice),
    deadline: String(goal.deadline),
    horizonMonths: num(goal.horizonMonths),
    currentSavings: num(goal.currentSavings),
    monthlyContributionCapacity: num(goal.monthlyContributionCapacity),
    annualInflationRate: num(goal.annualInflationRate),
    riskCapacity: goal.riskCapacity as RiskCapacity,
  };
}

function mapAllocationToWeights(
  allocations: Record<string, unknown>[],
): AllocationWeight[] {
  return (allocations || []).map((a) => ({
    assetClass: a.assetClass as AssetClass,
    weight: num(a.weight),
  }));
}

/* ------------------------------------------------------------------ */
/* Goals                                                              */
/* ------------------------------------------------------------------ */

export async function createGoal(userId: string, body: GoalCreateInput) {
  const input: GoalInput = {
    currentPrice: body.currentPrice,
    deadline: String(body.deadline),
    horizonMonths: body.horizonMonths,
    currentSavings: body.currentSavings,
    monthlyContributionCapacity: body.monthlyContributionCapacity,
    annualInflationRate: body.annualInflationRate,
    riskCapacity: body.riskCapacity,
  };
  const target = calculateTarget(input);
  const goal = await db.goal.create({
    data: {
      userId,
      title: body.title,
      description: body.description ?? null,
      currentPrice: body.currentPrice,
      targetAmount: target.targetAmount,
      deadline: new Date(body.deadline),
      horizonMonths: body.horizonMonths,
      annualInflationRate: body.annualInflationRate,
      currentSavings: body.currentSavings,
      monthlyContributionCapacity: body.monthlyContributionCapacity,
      riskCapacity: body.riskCapacity,
      status: 'DRAFT',
    },
  });
  await db.auditEvent.create({
    data: {
      userId,
      goalId: goal.id,
      eventType: 'GOAL_CREATED',
      metadata: { title: body.title },
    },
  });
  return goal;
}

export async function listGoals(userId: string) {
  return db.goal.findMany({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
    include: {
      plans: { orderBy: { version: 'desc' }, take: 1 },
      _count: { select: { contributions: true, scenarioRuns: true } },
    },
  });
}

export async function getGoal(userId: string, goalId: string) {
  const goal = await db.goal.findFirst({
    where: { id: goalId, userId },
    include: {
      plans: { orderBy: [{ version: 'desc' }], include: { allocations: true } },
      contributions: { orderBy: { contributionDate: 'desc' } },
      scenarioRuns: { orderBy: { createdAt: 'desc' } },
    },
  });
  if (!goal) throw new AppError('Goal not found', 404);
  return goal;
}

export async function updateGoal(userId: string, goalId: string, body: GoalUpdateInput) {
  const existing = await db.goal.findFirst({ where: { id: goalId, userId } });
  if (!existing) throw new AppError('Goal not found', 404);
  return db.goal.update({
    where: { id: goalId },
    data: {
      title: body.title,
      description: body.description ?? null,
      currentPrice: body.currentPrice,
      deadline: body.deadline ? new Date(body.deadline) : undefined,
      horizonMonths: body.horizonMonths,
      annualInflationRate: body.annualInflationRate,
      currentSavings: body.currentSavings,
      monthlyContributionCapacity: body.monthlyContributionCapacity,
      riskCapacity: body.riskCapacity,
    },
  });
}

export async function deleteGoal(userId: string, goalId: string) {
  const existing = await db.goal.findFirst({ where: { id: goalId, userId } });
  if (!existing) throw new AppError('Goal not found', 404);
  await db.goal.delete({ where: { id: goalId } });
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Calculate                                                          */
/* ------------------------------------------------------------------ */

export async function calculateGoal(userId: string, goalId: string) {
  const goal = await getGoal(userId, goalId);
  const input = mapGoalToInput(goal);
  const target = calculateTarget(input);
  return { goalId: goal.id, target };
}

/* ------------------------------------------------------------------ */
/* Allocate                                                           */
/* ------------------------------------------------------------------ */

export async function allocateGoal(userId: string, goalId: string) {
  const goal = await getGoal(userId, goalId);
  const input = mapGoalToInput(goal);
  const assumptions = defaultReturnAssumptions();

  // Step 1: target
  const target = calculateTarget(input);

  // Step 2: propose allocation (weights depend only on horizon+risk; a
  // placeholder feasibility is fine because shortfall never raises risk).
  const placeholderFeasibility = {
    targetAmount: target.targetAmount,
    projectedValue: 0,
    surplus: 0,
    shortfall: target.targetAmount,
    isFeasible: false,
    assumptions: {},
  };
  const provisional = proposeAllocation(
    input,
    placeholderFeasibility,
    assumptions,
  );

  // Step 3: projection with the proposed allocation
  const projection = projectValue(
    input,
    provisional.weights,
    assumptions,
    target.targetAmount,
  );

  // Step 4: real feasibility with the proposed allocation
  const feasibility = evaluateFeasibility({
    targetAmount: target.targetAmount,
    projectedValue: projection.totalProjectedValue,
    monthlyContributionCapacity: input.monthlyContributionCapacity,
    currentSavings: input.currentSavings,
    horizonMonths: input.horizonMonths,
    allocation: provisional.weights,
    returnAssumptions: assumptions,
  });

  // Step 5: final proposal (same weights, real reason codes)
  const proposal = proposeAllocation(input, feasibility, assumptions);

  // Step 6: persist plan (version auto-incremented) as PROPOSED
  const maxVersion = await db.plan.aggregate({
    where: { goalId },
    _max: { version: true },
  });
  const nextVersion = (maxVersion._max.version ?? 0) + 1;

  const plan = await db.$transaction(async (tx) => {
    const created = await tx.plan.create({
      data: {
        goalId,
        version: nextVersion,
        monthlyContribution: input.monthlyContributionCapacity,
        projectedValue: projection.totalProjectedValue,
        shortfall: feasibility.shortfall,
        assumptions: {
          target: target.targetAmount,
          returnAssumptions: assumptions,
          allocation: provisional.weights,
          compounding: 'annual',
          contributionTiming: 'end-of-month',
          taxesFeesExcluded: true,
        },
        status: 'PROPOSED',
      },
      include: { allocations: true },
    });
    await tx.allocation.createMany({
      data: proposal.weights.map((w) => ({
        planId: created.id,
        assetClass: w.assetClass,
        weight: w.weight,
      })),
    });
    await tx.auditEvent.create({
      data: {
        userId,
        goalId,
        eventType: 'PLAN_PROPOSED',
        metadata: { planId: created.id, version: nextVersion },
      },
    });
    return created;
  });

  const savedAllocations = await db.allocation.findMany({
    where: { planId: plan.id },
  });

  return {
    plan: { ...plan, allocations: savedAllocations },
    proposal,
    target,
    projection,
    feasibility,
  };
}

/* ------------------------------------------------------------------ */
/* Plans — approve / reject                                           */
/* ------------------------------------------------------------------ */

export async function approvePlan(userId: string, planId: string) {
  return db.$transaction(async (tx) => {
    const plan = await tx.plan.findUnique({
      where: { id: planId },
      include: { goal: true },
    });
    if (!plan || plan.goal.userId !== userId) {
      throw new AppError('Plan not found', 404);
    }
    if (plan.status !== 'PROPOSED') {
      throw new AppError('Only proposed plans can be approved', 400);
    }
    // Deactivate any other active plan for this goal (one active at a time).
    await tx.plan.updateMany({
      where: { goalId: plan.goalId, status: 'ACTIVE' },
      data: { status: 'DRAFT' },
    });
    const updated = await tx.plan.update({
      where: { id: planId },
      data: { status: 'ACTIVE' },
      include: { allocations: true },
    });
    await tx.approval.create({
      data: { planId, userId, decision: 'APPROVED' },
    });
    await tx.auditEvent.create({
      data: {
        userId,
        goalId: plan.goalId,
        eventType: 'PLAN_APPROVED',
        metadata: { planId },
      },
    });
    return updated;
  });
}

export async function rejectPlan(userId: string, planId: string) {
  const plan = await db.plan.findUnique({
    where: { id: planId },
    include: { goal: true },
  });
  if (!plan || plan.goal.userId !== userId) {
    throw new AppError('Plan not found', 404);
  }
  if (plan.status !== 'PROPOSED') {
    throw new AppError('Only proposed plans can be rejected', 400);
  }
  const updated = await db.plan.update({
    where: { id: planId },
    data: { status: 'REJECTED' },
  });
  await db.approval.create({
    data: { planId, userId, decision: 'REJECTED' },
  });
  await db.auditEvent.create({
    data: {
      userId,
      goalId: plan.goalId,
      eventType: 'PLAN_REJECTED',
      metadata: { planId },
    },
  });
  return updated;
}

/* ------------------------------------------------------------------ */
/* Scenarios                                                          */
/* ------------------------------------------------------------------ */

export async function listScenarios(userId: string, goalId: string) {
  await assertGoalOwnership(userId, goalId);
  return db.scenarioRun.findMany({
    where: { goalId },
    orderBy: { createdAt: 'desc' },
  });
}

export async function runScenarioForGoal(
  userId: string,
  goalId: string,
  scenarioType: ScenarioType,
) {
  const goal = await getGoal(userId, goalId);
  const input = mapGoalToInput(goal);
  const assumptions = defaultReturnAssumptions();

  // Build the current snapshot from the latest plan (or a default one).
  const latestPlan = await db.plan.findFirst({
    where: { goalId },
    orderBy: { version: 'desc' },
    include: { allocations: true },
  });

  let snapshot: PlanSnapshot;
  if (latestPlan) {
    snapshot = {
      goalInput: input,
      allocation: mapAllocationToWeights(latestPlan.allocations),
      returnAssumptions: assumptions,
      projection: {
        totalProjectedValue: num(latestPlan.projectedValue),
        targetAmount: num(latestPlan.shortfall ? 0 : 0), // placeholder
        shortfall: num(latestPlan.shortfall),
        surplus: 0,
        futureValueOfSavings: 0,
        futureValueOfContributions: 0,
        byAssetClass: {},
      },
      feasibility: {
        targetAmount: 0,
        projectedValue: num(latestPlan.projectedValue),
        surplus: 0,
        shortfall: num(latestPlan.shortfall),
        isFeasible: num(latestPlan.shortfall) <= 0,
        assumptions: {},
      },
    } as PlanSnapshot;
  } else {
    snapshot = defaultScenarioInput(input);
  }

  const result = runScenario(snapshot, scenarioType);

  const saved = await db.scenarioRun.create({
    data: {
      goalId,
      scenarioType,
      inputSnapshot: result.inputSnapshot as unknown as Prisma.InputJsonValue,
      resultSnapshot: result.resultSnapshot as unknown as Prisma.InputJsonValue,
    },
  });
  await db.auditEvent.create({
    data: {
      userId,
      goalId,
      eventType: 'SCENARIO_RUN',
      metadata: { scenarioType, planId: result.resultSnapshot.projection?.targetAmount },
    },
  });
  return { ...result, id: saved.id };
}

/* ------------------------------------------------------------------ */
/* Contributions                                                      */
/* ------------------------------------------------------------------ */

export async function createContribution(
  userId: string,
  goalId: string,
  body: ContributionCreateInput,
) {
  await assertGoalOwnership(userId, goalId);
  const contribution = await db.contribution.create({
    data: {
      goalId,
      userId,
      amount: body.amount,
      contributionDate: new Date(body.contributionDate),
      note: body.note ?? null,
    },
  });
  await db.auditEvent.create({
    data: {
      userId,
      goalId,
      eventType: 'CONTRIBUTION_ADDED',
      metadata: { amount: body.amount },
    },
  });
  return contribution;
}

export async function listContributions(userId: string, goalId: string) {
  await assertGoalOwnership(userId, goalId);
  return db.contribution.findMany({
    where: { goalId },
    orderBy: { contributionDate: 'desc' },
  });
}

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

async function assertGoalOwnership(userId: string, goalId: string) {
  const goal = await db.goal.findFirst({ where: { id: goalId, userId } });
  if (!goal) throw new AppError('Goal not found', 404);
}
