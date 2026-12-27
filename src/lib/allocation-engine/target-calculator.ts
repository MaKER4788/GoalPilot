/**
 * target-calculator.ts — inflation-adjusted target.
 *
 * Formula (Plan §4.2):
 *   Future Target = Current Price × (1 + Annual Inflation Rate)^Years
 *
 * Compounding is annual. Years may be fractional (horizonMonths / 12).
 * All monetary outputs are rounded to the nearest paise.
 */

import type { GoalInput, TargetResult } from './types';
import { roundRupees } from './money';

export function validateGoalInput(input: GoalInput): void {
  const problems: string[] = [];

  if (!Number.isFinite(input.currentPrice) || input.currentPrice < 0) {
    problems.push('currentPrice must be a non-negative number');
  }
  if (!Number.isFinite(input.horizonMonths) || input.horizonMonths <= 0) {
    problems.push('horizonMonths must be a positive number');
  }
  if (!Number.isFinite(input.currentSavings) || input.currentSavings < 0) {
    problems.push('currentSavings must be a non-negative number');
  }
  if (
    !Number.isFinite(input.monthlyContributionCapacity) ||
    input.monthlyContributionCapacity < 0
  ) {
    problems.push('monthlyContributionCapacity must be a non-negative number');
  }
  if (!Number.isFinite(input.annualInflationRate) || input.annualInflationRate < 0) {
    problems.push('annualInflationRate must be a non-negative number');
  }
  if (
    !['LOW', 'MODERATE', 'HIGH'].includes(input.riskCapacity ?? '')
  ) {
    problems.push('riskCapacity must be one of LOW, MODERATE, HIGH');
  }
  if (!input.deadline || String(input.deadline).trim().length === 0) {
    problems.push('deadline is required');
  }

  if (problems.length > 0) {
    throw new Error(`Invalid goal input: ${problems.join('; ')}`);
  }
}

/** Calculate the inflation-adjusted target amount. */
export function calculateTarget(input: GoalInput): TargetResult {
  validateGoalInput(input);

  const horizonYears = input.horizonMonths / 12;
  const inflationFactor = Math.pow(
    1 + input.annualInflationRate / 100,
    horizonYears,
  );
  const targetAmount = roundRupees(input.currentPrice * inflationFactor);

  return {
    targetAmount,
    horizonYears,
    assumptions: {
      annualInflationRate: input.annualInflationRate,
      compounding: 'annual',
      formula:
        'Future Target = Current Price × (1 + Annual Inflation Rate)^Years',
    },
  };
}
