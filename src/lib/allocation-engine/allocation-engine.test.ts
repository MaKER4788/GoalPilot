/**
 * allocation-engine.test.ts — unit tests for the financial engine.
 *
 * Includes the mandatory Aarav sample case (Plan §10). Expected results are
 * asserted against the documented conventions, not hardcoded into the engine.
 */

import {
  describe,
  it,
  expect,
} from 'vitest';
import {
  calculateTarget,
  validateGoalInput,
} from './target-calculator';
import {
  monthlyEffectiveRate,
  annuityFutureValue,
} from './contribution-calculator';
import {
  defaultReturnAssumptions,
  validateAllocation,
  projectValue,
} from './projection-engine';
import {
  blendedAnnualRate,
  assessGoal,
} from './feasibility-engine';
import {
  maxEquityPercent,
  assertValidAllocation,
  enforceCapitalPreservation,
} from './risk-constraints';
import {
  proposeAllocation,
} from './allocation-rules';
import {
  runScenario,
  defaultScenarioInput,
} from './scenario-engine';
import type { GoalInput, AllocationWeight } from './types';

/** Aarav sample case (Plan §10). */
const AARAV: GoalInput = {
  currentPrice: 120000,
  deadline: '2026-12-27',
  horizonMonths: 24,
  currentSavings: 40000,
  monthlyContributionCapacity: 3000,
  annualInflationRate: 5,
  riskCapacity: 'MODERATE',
};

const AARAV_ALLOCATION: AllocationWeight[] = [
  { assetClass: 'SAVINGS', weight: 20 },
  { assetClass: 'DEBT', weight: 50 },
  { assetClass: 'EQUITY', weight: 30 },
  { assetClass: 'GOLD', weight: 0 },
];

describe('target calculator', () => {
  it('computes Aarav inflation-adjusted target as ₹1,32,300', () => {
    const result = calculateTarget(AARAV);
    expect(result.targetAmount).toBe(132300);
    expect(result.horizonYears).toBeCloseTo(2, 4);
    expect(result.assumptions.compounding).toBe('annual');
    expect(result.assumptions.formula).toContain('^Years');
  });

  it('validates inputs', () => {
    expect(() =>
      validateGoalInput({ ...AARAV, currentPrice: -100 }),
    ).toThrow();
    expect(() =>
      validateGoalInput({ ...AARAV, horizonMonths: 0 }),
    ).toThrow();
    expect(() =>
      validateGoalInput({ ...AARAV, annualInflationRate: -5 }),
    ).toThrow();
    expect(() =>
      validateGoalInput(
        { ...AARAV, riskCapacity: 'INVALID' } as unknown as GoalInput,
      ),
    ).toThrow();
    expect(() => validateGoalInput({ ...AARAV, deadline: '' })).toThrow();
  });

  it('supports fractional years', () => {
    const eighteenMonths = { ...AARAV, horizonMonths: 18, currentPrice: 100000, annualInflationRate: 10 };
    const result = calculateTarget(eighteenMonths);
    expect(result.targetAmount).toBeCloseTo(100000 * Math.pow(1.10, 1.5), 0);
    expect(result.horizonYears).toBeCloseTo(1.5, 4);
  });
});

describe('contribution calculator', () => {
  it('derives monthly effective rate from annual effective rate', () => {
    const monthly = monthlyEffectiveRate(12); // 12% annual effective
    expect((1 + monthly) ** 12).toBeCloseTo(1.12, 6);
  });

  it('computes annuity future value', () => {
    // Zero rate -> simple sum.
    expect(annuityFutureValue(1000, 0, 12)).toBe(12000);
    // Positive rate.
    const fv = annuityFutureValue(1000, monthlyEffectiveRate(12), 12);
    expect(fv).toBeGreaterThan(12000);
  });
});

describe('projection engine', () => {
  it('savings-only Aarav projection compounds savings at 3%', () => {
    const savingsOnly: AllocationWeight[] = [
      { assetClass: 'SAVINGS', weight: 100 },
      { assetClass: 'DEBT', weight: 0 },
      { assetClass: 'EQUITY', weight: 0 },
      { assetClass: 'GOLD', weight: 0 },
    ];
    const result = projectValue(AARAV, savingsOnly, defaultReturnAssumptions());
    expect(result.totalProjectedValue).toBeGreaterThan(0);
    expect(result.byAssetClass.SAVINGS.futureValueOfSavings).toBe(
      Math.round(40000 * Math.pow(1.03, 2)),
    );
    expect(result.assumptions.contributionTiming).toBe('end-of-month');
    expect(result.assumptions.taxesFeesExcluded).toBe(true);
  });

  it('debt-only Aarav projection compounds savings at 7%', () => {
    const debtOnly: AllocationWeight[] = [
      { assetClass: 'SAVINGS', weight: 0 },
      { assetClass: 'DEBT', weight: 100 },
      { assetClass: 'EQUITY', weight: 0 },
      { assetClass: 'GOLD', weight: 0 },
    ];
    const result = projectValue(AARAV, debtOnly, defaultReturnAssumptions());
    expect(result.byAssetClass.DEBT.futureValueOfSavings).toBe(
      Math.round(40000 * Math.pow(1.07, 2)),
    );
  });

  it('mixed allocation sums class totals to the portfolio total (approximately)', () => {
    const result = projectValue(AARAV, AARAV_ALLOCATION, defaultReturnAssumptions());
    const classTotal = Object.values(result.byAssetClass).reduce(
      (sum, c) => sum + c.total,
      0,
    );
    expect(classTotal).toBeCloseTo(result.totalProjectedValue, 0); // paise rounding tolerance
  });

  it('rejects allocations that do not sum to 100', () => {
    const bad: AllocationWeight[] = [
      { assetClass: 'SAVINGS', weight: 50 },
      { assetClass: 'DEBT', weight: 40 },
    ];
    expect(() => projectValue(AARAV, bad, defaultReturnAssumptions())).toThrow();
    const validation = validateAllocation(bad);
    expect(validation.valid).toBe(false);
  });

  it('rejects out-of-range weights', () => {
    const bad: AllocationWeight[] = [
      { assetClass: 'SAVINGS', weight: 110 },
      { assetClass: 'DEBT', weight: -10 },
    ];
    const validation = validateAllocation(bad);
    expect(validation.valid).toBe(false);
  });
});

describe('feasibility engine', () => {
  it('Aarav is not feasible at capacity (shortfall reported)', () => {
    const { target, feasibility } = assessGoal(
      AARAV,
      AARAV_ALLOCATION,
      defaultReturnAssumptions(),
    );
    expect(target.targetAmount).toBe(132300);
    expect(feasibility.targetAmount).toBe(132300);
    expect(feasibility.shortfall).toBeGreaterThan(0);
    expect(feasibility.isFeasible).toBe(false);
    expect(feasibility.requiredMonthlyContribution).toBeGreaterThan(0);
    expect(feasibility.projectedValue).toBeGreaterThan(0);
  });

  it('required monthly contribution does not exceed capacity when feasible', () => {
    // High contribution capacity should make it feasible.
    const highCapacity = { ...AARAV, monthlyContributionCapacity: 20000 };
    const { feasibility } = assessGoal(
      highCapacity,
      AARAV_ALLOCATION,
      defaultReturnAssumptions(),
    );
    expect(feasibility.isFeasible).toBe(true);
    expect(feasibility.shortfall).toBe(0);
    expect(feasibility.surplus).toBeGreaterThan(0);
  });

  it('blended annual return is the weighted average', () => {
    const blended = blendedAnnualRate(AARAV_ALLOCATION, defaultReturnAssumptions());
    const expected = 0.2 * 3 + 0.5 * 7 + 0.3 * 12 + 0 * 8;
    expect(blended).toBeCloseTo(expected, 4);
  });
});

describe('risk constraints', () => {
  it('caps equity at zero for short horizons regardless of risk capacity', () => {
    for (const risk of ['LOW', 'MODERATE', 'HIGH'] as const) {
      const cap = maxEquityPercent(risk, 6);
      expect(cap).toBe(0);
    }
  });

  it('allows equity for medium horizon at moderate risk', () => {
    expect(maxEquityPercent('MODERATE', 24)).toBe(30);
  });

  it('enforceCapitalPreservation clamps equity and re-normalises to 100', () => {
    // Short horizon (6mo), moderate risk: equity cap = 0. Start from a valid
    // allocation (sums to 100) with 30% equity; excess must move to savings.
    const overallocated: AllocationWeight[] = [
      { assetClass: 'SAVINGS', weight: 40 },
      { assetClass: 'DEBT', weight: 30 },
      { assetClass: 'EQUITY', weight: 30 },
      { assetClass: 'GOLD', weight: 0 },
    ];
    const fixed = enforceCapitalPreservation(overallocated, 'MODERATE', 6);
    const total = fixed.reduce((a, b) => a + b.weight, 0);
    expect(total).toBe(100);
    const equity = fixed.find((w) => w.assetClass === 'EQUITY');
    expect(equity?.weight).toBe(0);
    const savings = fixed.find((w) => w.assetClass === 'SAVINGS');
    expect(savings?.weight).toBe(70); // 40 + 30 excess
  });

  it('assertValidAllocation throws on bad weights', () => {
    expect(() =>
      assertValidAllocation([{ assetClass: 'SAVINGS', weight: 50 }]),
    ).toThrow();
  });
});

describe('allocation rules', () => {
  it('proposes a valid allocation summing to 100 for Aarav', () => {
    const { feasibility } = assessGoal(
      AARAV,
      AARAV_ALLOCATION,
      defaultReturnAssumptions(),
    );
    const proposal = proposeAllocation(AARAV, feasibility, defaultReturnAssumptions());
    const total = proposal.weights.reduce((a, b) => a + b.weight, 0);
    expect(total).toBe(100);
    expect(proposal.totalWeight).toBe(100);
    expect(proposal.requiresApproval).toBe(true);
    expect(proposal.reasonCodes.length).toBeGreaterThan(0);
    expect(proposal.riskLimitations.length).toBeGreaterThan(0);
    expect(proposal.rationale.length).toBeGreaterThan(0);
    // Aarav is medium-term moderate risk: 20/50/30/0.
    expect(proposal.weights.find((w) => w.assetClass === 'SAVINGS')?.weight).toBe(20);
    expect(proposal.weights.find((w) => w.assetClass === 'DEBT')?.weight).toBe(50);
    expect(proposal.weights.find((w) => w.assetClass === 'EQUITY')?.weight).toBe(30);
  });

  it('does not raise equity solely because of a shortfall', () => {
    const lowRiskShortfall: GoalInput = { ...AARAV, riskCapacity: 'LOW', horizonMonths: 6 };
    const alloc: AllocationWeight[] = [
      { assetClass: 'SAVINGS', weight: 100 }, { assetClass: 'DEBT', weight: 0 },
      { assetClass: 'EQUITY', weight: 0 }, { assetClass: 'GOLD', weight: 0 },
    ];
    const { feasibility } = assessGoal(lowRiskShortfall, alloc, defaultReturnAssumptions());
    const proposal = proposeAllocation(lowRiskShortfall, feasibility, defaultReturnAssumptions());
    const equity = proposal.weights.find((w) => w.assetClass === 'EQUITY')?.weight;
    expect(equity).toBe(0); // short horizon + low risk => no equity despite shortfall
    expect(proposal.reasonCodes).toContain('EQUITY_EXCLUDED_SHORT_HORIZON');
  });
});

describe('scenario engine', () => {
  const baseSnapshot = defaultScenarioInput(AARAV);

  it('runs market dip and reduces equity corpus by 15%', () => {
    const equityBefore = baseSnapshot.projection.byAssetClass.EQUITY.total;
    const result = runScenario(baseSnapshot, 'MARKET_DIP');
    const equityAfter = result.resultSnapshot.projection.byAssetClass.EQUITY.total;
    expect(equityAfter).toBeCloseTo(equityBefore * 0.85, 0);
    expect(result.requiresApproval).toBe(true);
    expect(result.comparison.changes.length).toBeGreaterThan(0);
    expect(result.explanation.length).toBeGreaterThan(0);
  });

  it('runs market rally and increases equity corpus by 25%', () => {
    const equityBefore = baseSnapshot.projection.byAssetClass.EQUITY.total;
    const result = runScenario(baseSnapshot, 'MARKET_RALLY');
    const equityAfter = result.resultSnapshot.projection.byAssetClass.EQUITY.total;
    expect(equityAfter).toBeCloseTo(equityBefore * 1.25, 0);
  });

  it('inflation shock raises the target', () => {
    const result = runScenario(baseSnapshot, 'INFLATION_SHOCK');
    const targetAfter = result.resultSnapshot.projection.targetAmount;
    expect(targetAfter).toBeGreaterThan(baseSnapshot.projection.targetAmount);
    expect(result.comparison.changes.some((c) => c.includes('Inflation shock'))).toBe(true);
  });

  it('repo rate reduction lowers debt return assumption by 0.5pp', () => {
    const result = runScenario(baseSnapshot, 'REPO_RATE_REDUCTION');
    const debtAfter = result.resultSnapshot.returnAssumptions.DEBT;
    expect(debtAfter).toBeCloseTo(6.5, 4); // 7% - 0.5pp
    expect(result.comparison.changes.some((c) => c.includes('0.5'))).toBe(true);
  });

  it('income increase raises contribution capacity and projected value', () => {
    const result = runScenario(baseSnapshot, 'INCOME_INCREASE');
    const capacityAfter = result.resultSnapshot.goalInput.monthlyContributionCapacity;
    expect(capacityAfter).toBeCloseTo(3000 * 1.2, 4);
    expect(result.comparison.changes.some((c) => c.includes('Income increase'))).toBe(true);
  });

  it('job loss pauses contributions for 2 months and lowers projected value', () => {
    const result = runScenario(baseSnapshot, 'JOB_LOSS');
    expect(result.resultSnapshot.projection.totalProjectedValue).toBeLessThan(
      baseSnapshot.projection.totalProjectedValue,
    );
    expect(result.comparison.changes.some((c) => c.includes('paused'))).toBe(true);
  });
});

describe('default scenario input', () => {
  it('builds a valid snapshot for Aarav', () => {
    const snapshot = defaultScenarioInput(AARAV);
    const total = snapshot.allocation.reduce((a, b) => a + b.weight, 0);
    expect(total).toBe(100);
    expect(snapshot.projection.totalProjectedValue).toBeGreaterThan(0);
    expect(snapshot.feasibility.targetAmount).toBe(132300);
  });
});
