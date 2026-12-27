/**
 * risk-constraints.ts — risk and product constraints for allocations.
 *
 * Constraints (Plan §4.5, §2.3 rules 3, 4, 5):
 *   - Allocation weights must each be 0-100 and sum to 100.
 *   - Every allocation candidate passes risk and product constraints.
 *   - Short horizons require capital preservation: equity is capped at 0 for
     short-term goals (< 12 months) regardless of risk capacity.
 *   - A shortfall must NOT automatically trigger higher-risk allocations.
 */

import type { AllocationWeight, AssetClass, RiskCapacity } from './types';
import { horizonBand } from './constants';
import { roundRupees } from './money';

// Maximum equity weight permitted by horizon band and risk capacity.
const MAX_EQUITY: Record<'SHORT' | 'MEDIUM' | 'LONG', Record<RiskCapacity, number>> = {
  SHORT: { LOW: 0, MODERATE: 0, HIGH: 0 },
  MEDIUM: { LOW: 0, MODERATE: 30, HIGH: 50 },
  LONG: { LOW: 20, MODERATE: 40, HIGH: 60 },
};

export function maxEquityPercent(
  riskCapacity: RiskCapacity,
  horizonMonths: number,
): number {
  return MAX_EQUITY[horizonBand(horizonMonths)][riskCapacity];
}

/** Validate that an allocation is well-formed. */
export function assertValidAllocation(allocation: AllocationWeight[]): void {
  const problems: string[] = [];
  if (!allocation || allocation.length === 0) {
    throw new Error('allocation must not be empty');
  }
  const seen = new Set<string>();
  for (const w of allocation) {
    if (!w.assetClass || !Number.isFinite(w.weight)) {
      problems.push(`invalid allocation entry: ${JSON.stringify(w)}`);
      continue;
    }
    if (seen.has(w.assetClass)) {
      problems.push(`duplicate asset class ${w.assetClass}`);
    }
    seen.add(w.assetClass);
    if (w.weight < 0 || w.weight > 100) {
      problems.push(
        `weight for ${w.assetClass} must be between 0 and 100, got ${w.weight}`,
      );
    }
  }
  const total = roundRupees(allocation.reduce((a, b) => a + b.weight, 0));
  if (Math.abs(total - 100) > 0.01) {
    problems.push(`allocation weights must sum to 100, got ${total}`);
  }
  if (problems.length > 0) {
    throw new Error(`Invalid allocation: ${problems.join('; ')}`);
  }
}

/**
 * Clamp equity to the capital-preservation limit for the horizon/risk and
 * re-normalise remaining weight to savings (the capital-preservation class).
 * Returns a valid allocation summing to 100.
 */
export function enforceCapitalPreservation(
  allocation: AllocationWeight[],
  riskCapacity: RiskCapacity,
  horizonMonths: number,
): AllocationWeight[] {
  assertValidAllocation(allocation);
  const cap = maxEquityPercent(riskCapacity, horizonMonths);
  const result = allocation.map((w) => ({
    assetClass: w.assetClass,
    weight: w.weight,
  }));

  const equity = result.find((w) => w.assetClass === 'EQUITY');
  if (equity && equity.weight > cap) {
    const excess = equity.weight - cap;
    equity.weight = cap;
    // Shift excess to savings (capital preservation), then debt if savings absent.
    const savings = result.find((w) => w.assetClass === 'SAVINGS');
    if (savings) {
      savings.weight = roundRupees(savings.weight + excess);
    } else {
      const debt = result.find((w) => w.assetClass === 'DEBT');
      if (debt) debt.weight = roundRupees(debt.weight + excess);
    }
  }

  assertValidAllocation(result);
  return result;
}

export function validateRiskCapacity(value: unknown): RiskCapacity {
  if (value === 'LOW' || value === 'MODERATE' || value === 'HIGH') {
    return value;
  }
  throw new Error(
    `riskCapacity must be one of LOW, MODERATE, HIGH, got ${JSON.stringify(value)}`,
  );
}

export function validateAssetClass(value: unknown): AssetClass {
  const valid: AssetClass[] = ['SAVINGS', 'DEBT', 'EQUITY', 'GOLD'];
  if (valid.includes(value as AssetClass)) {
    return value as AssetClass;
  }
  throw new Error(`Invalid asset class: ${JSON.stringify(value)}`);
}
