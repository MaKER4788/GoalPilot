/**
 * feasibility-engine.ts — feasibility and required contribution.
 *
 * Convention:
 *   - isFeasible = projected value (at full monthly contribution capacity)
 *     meets or exceeds the inflation-adjusted target.
 *   - requiredMonthlyContribution = the monthly contribution needed for the
 *     projected value to equal the target exactly, computed using the
 *     allocation-weighted blended annual return. If the target is already
 *     covered by current savings alone, no contribution is required.
 *   - A shortfall never triggers a higher-risk allocation (Plan §2.3 rule 5);
 *     this engine only reports the gap — it does not prescribe riskier assets.
 */

import type {
  FeasibilityInput,
  FeasibilityResult,
  AllocationWeight,
  ReturnAssumptions,
} from './types';
import { calculateTarget } from './target-calculator';
import { projectValue } from './projection-engine';
import { monthlyEffectiveRate } from './contribution-calculator';
import { nonNegative, roundRupees } from './money';

/** Allocation-weighted blended annual return (percent, effective). */
export function blendedAnnualRate(
  allocation: AllocationWeight[],
  returnAssumptions: ReturnAssumptions,
): number {
  let blended = 0;
  for (const { assetClass, weight } of allocation) {
    const rate = returnAssumptions[assetClass];
    if (rate === undefined) {
      throw new Error(`No return assumption for asset class ${assetClass}`);
    }
    blended += (weight / 100) * rate;
  }
  return roundRupees(blended); // percent, 2 dp
}

/**
 * Evaluate whether the goal is feasible and the contribution required.
 */
export function evaluateFeasibility(
  input: FeasibilityInput,
): FeasibilityResult {
  const {
    targetAmount,
    projectedValue,
    monthlyContributionCapacity,
    currentSavings,
    horizonMonths,
    allocation,
    returnAssumptions,
  } = input;

  const surplus = nonNegative(projectedValue - targetAmount);
  const shortfall = nonNegative(targetAmount - projectedValue);
  const isFeasible = shortfall <= 0;

  let requiredMonthlyContribution: number | undefined;
  if (shortfall > 0) {
    const horizonYears = horizonMonths / 12;
    const blended = blendedAnnualRate(allocation, returnAssumptions);
    const monthlyRate = monthlyEffectiveRate(blended);

    // Future value of current savings at the blended annual rate.
    const savingsFV =
      currentSavings * Math.pow(1 + blended / 100, horizonYears);

    // Annuity factor for end-of-month contributions.
    let annuityFactor: number;
    if (Math.abs(monthlyRate) < 1e-12) {
      annuityFactor = horizonMonths;
    } else {
      annuityFactor =
        (Math.pow(1 + monthlyRate, horizonMonths) - 1) / monthlyRate;
    }

    const neededFromContributions = targetAmount - savingsFV;
    if (neededFromContributions > 0 && annuityFactor > 0) {
      requiredMonthlyContribution = roundRupees(
        neededFromContributions / annuityFactor,
      );
    } else {
      requiredMonthlyContribution = 0;
    }
  }

  return {
    targetAmount: roundRupees(targetAmount),
    projectedValue: roundRupees(projectedValue),
    surplus,
    shortfall,
    requiredMonthlyContribution,
    isFeasible,
    assumptions: {
      horizonMonths,
      monthlyContributionCapacity: roundRupees(monthlyContributionCapacity),
      currentSavings: roundRupees(currentSavings),
      compounding: 'annual',
      contributionTiming: 'end-of-month',
      blendedAnnualReturnPercent: allocation
        ? blendedAnnualRate(allocation, returnAssumptions)
        : undefined,
      taxesFeesExcluded: true,
    },
  };
}

/**
 * Convenience: run target + projection + feasibility end-to-end for a goal.
 */
export function assessGoal(
  goalInput: {
    currentPrice: number;
    deadline: string;
    horizonMonths: number;
    currentSavings: number;
    monthlyContributionCapacity: number;
    annualInflationRate: number;
    riskCapacity: 'LOW' | 'MODERATE' | 'HIGH';
  },
  allocation: AllocationWeight[],
  returnAssumptions: ReturnAssumptions,
): {
  target: ReturnType<typeof calculateTarget>;
  projection: ReturnType<typeof projectValue>;
  feasibility: FeasibilityResult;
} {
  const target = calculateTarget(goalInput);
  const projection = projectValue(
    goalInput,
    allocation,
    returnAssumptions,
    target.targetAmount,
  );
  const feasibility = evaluateFeasibility({
    targetAmount: target.targetAmount,
    projectedValue: projection.totalProjectedValue,
    monthlyContributionCapacity: goalInput.monthlyContributionCapacity,
    currentSavings: goalInput.currentSavings,
    horizonMonths: goalInput.horizonMonths,
    allocation,
    returnAssumptions,
  });
  return { target, projection, feasibility };
}
