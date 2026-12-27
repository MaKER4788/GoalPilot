/**
 * ai/service.test.ts — unit tests for the AI service deterministic fallback.
 *
 * Tests run without ANTHROPIC_API_KEY, so the deterministic fallback path is
 * exercised. AI never calculates projections or sets allocations; it only
 * explains engine outputs or suggests fields the user confirms (Plan §2.3).
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { interpretGoal, explainPlan, interpretScenario } from './service';
import type { InterpretGoalOutput } from './schemas';

// Mock the db module so AI interaction persistence doesn't hit the real DB
// in unit tests. The deterministic fallback path is what's under test.
vi.mock('@/lib/db', () => ({
  db: {
    aIInteraction: {
      create: vi.fn().mockResolvedValue(undefined),
    },
  },
}));

import { db } from '@/lib/db';

beforeEach(() => {
  vi.mocked(db.aIInteraction.create).mockClear();
});

afterEach(() => {
  vi.mocked(db.aIInteraction.create).mockClear();
});

describe('interpretGoal (deterministic fallback)', () => {
  it('extracts price, horizon, inflation from natural language', async () => {
    const result = await interpretGoal({
      text: 'I want to buy a bike worth 1.2 lakh in 2 years.',
      userId: 'test-user',
    });
    expect(result.currentPrice).toBe(120000);
    expect(result.horizonMonths).toBe(24);
    expect(result.confidence).toBe('low');
  });

  it('extracts risk capacity from keywords', async () => {
    const high = await interpretGoal({ text: 'high risk aggressive goal', userId: 'u' });
    expect(high.riskCapacity).toBe('HIGH');

    const low = await interpretGoal({ text: 'low risk conservative goal', userId: 'u' });
    expect(low.riskCapacity).toBe('LOW');

    const mod = await interpretGoal({ text: 'normal goal', userId: 'u' });
    expect(mod.riskCapacity).toBe('MODERATE');
  });

  it('never invents values not present in text', async () => {
    const result = await interpretGoal({ text: 'save for a trip', userId: 'u' });
    expect(result.currentPrice).toBeUndefined();
    expect(result.currentSavings).toBeUndefined();
    expect(result.monthlyContributionCapacity).toBeUndefined();
  });

  it('validates output with Zod', async () => {
    const result = await interpretGoal({ text: 'buy a laptop worth 60000 in 12 months', userId: 'u' });
    const typed: InterpretGoalOutput = result;
    expect(typed.confidence).toBeDefined();
    expect(typeof typed.confidence).toBe('string');
  });
});

describe('explainPlan (deterministic fallback)', () => {
  const input = {
    currentPrice: 120000,
    deadline: '2028-12-27',
    horizonMonths: 24,
    currentSavings: 40000,
    monthlyContributionCapacity: 3000,
    annualInflationRate: 5,
    riskCapacity: 'MODERATE' as const,
  };
  const target = { targetAmount: 132300, horizonYears: 2, assumptions: { annualInflationRate: 5, compounding: 'annual', formula: 'Future Target = Current Price × (1 + Annual Inflation Rate)^Years' } };
  const projection = {
    futureValueOfSavings: 46438,
    futureValueOfContributions: 77386.24,
    totalProjectedValue: 123824.24,
    targetAmount: 132300,
    surplus: 0,
    shortfall: 8475.76,
    monthlyContribution: 3000,
    horizonMonths: 24,
    assumptions: {
      returnAssumptions: { SAVINGS: 3, DEBT: 7, EQUITY: 12, GOLD: 8 },
      allocation: [
        { assetClass: 'SAVINGS', weight: 20 },
        { assetClass: 'DEBT', weight: 50 },
        { assetClass: 'EQUITY', weight: 30 },
        { assetClass: 'GOLD', weight: 0 },
      ],
      compounding: 'annual',
      contributionTiming: 'end-of-month',
      monthlyRateDerivation: 'monthlyEffective = (1 + annualEffective)^(1/12) - 1',
      taxesFeesExcluded: true,
    },
    byAssetClass: {},
  };
  const feasibility = {
    targetAmount: 132300,
    projectedValue: 123824.24,
    surplus: 0,
    shortfall: 8475.76,
    requiredMonthlyContribution: 3330.62,
    isFeasible: false,
    assumptions: {},
  };
  const proposal = {
    weights: [
      { assetClass: 'SAVINGS', weight: 20 },
      { assetClass: 'DEBT', weight: 50 },
      { assetClass: 'EQUITY', weight: 30 },
      { assetClass: 'GOLD', weight: 0 },
    ],
    rationale: 'Balanced posture.',
    expectedAssumptions: { SAVINGS: 3, DEBT: 7, EQUITY: 12, GOLD: 8 },
    riskLimitations: ['Equity is market-dependent.'],
    reasonCodes: ['HORIZON_MEDIUM', 'RISK_CAPACITY_MODERATE'],
    requiresApproval: true,
    totalWeight: 100,
  };

  it('returns an explanation string from engine outputs', async () => {
    const result = await explainPlan({ input, target, projection, feasibility, proposal, userId: 'u' });
    expect(typeof result.explanation).toBe('string');
    expect(result.explanation.length).toBeGreaterThan(0);
    expect(result.explanation).toContain('1,32,300');
    expect(result.explanation).toContain('SAVINGS');
    expect(result.explanation).toContain('requires your approval');
  });

  it('does not promise guaranteed returns', async () => {
    const result = await explainPlan({ input, target, projection, feasibility, proposal, userId: 'u' });
    expect(result.explanation).not.toContain('guaranteed');
    expect(result.explanation).not.toContain('promise');
  });
});

describe('interpretScenario (deterministic fallback)', () => {
  it('returns an explanation from previous and updated snapshots', async () => {
    const previous = {
      projection: { totalProjectedValue: 123824.24, shortfall: 8475.76 },
      feasibility: { isFeasible: false, shortfall: 8475.76 },
    };
    const updated = {
      projection: { totalProjectedValue: 105250.60, shortfall: 27049.40 },
      feasibility: { isFeasible: false, shortfall: 27049.40 },
    };
    const result = await interpretScenario({
      scenarioType: 'MARKET_DIP',
      previous,
      updated,
      userId: 'u',
    });
    expect(typeof result.explanation).toBe('string');
    expect(result.explanation.length).toBeGreaterThan(0);
    expect(result.explanation).toContain('market dip');
  });
});
