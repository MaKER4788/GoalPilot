/**
 * projection-engine.ts — future value of savings + contributions.
 *
 * Convention (Plan §4.3):
 *   - Returns compound annually (annual effective rate).
 *   - Each asset class compounds independently at its own assumed annual
 *     effective rate; the portfolio total is the sum of class totals.
 *   - Monthly contributions are split across classes by weight and paid at
 *     the end of each month (ordinary annuity).
 *   - Monthly rate per class = (1 + annualEffective)^(1/12) - 1.
 *   - A fractional horizon uses horizonMonths / 12 years for the lump-sum
 *     savings compounding and horizonMonths monthly contributions.
 *   - Taxes, fees and exit loads are excluded (disclosed).
 *   - Outputs are rounded to the nearest paise.
 */

import type {
  AllocationWeight,
  AssetClass,
  GoalInput,
  ProjectionByAssetClass,
  ProjectionResult,
  ReturnAssumptions,
} from './types';
import { ASSET_CLASSES } from './types';
import { DEFAULT_RETURN_ASSUMPTIONS } from './constants';
import { monthlyEffectiveRate, annuityFutureValue } from './contribution-calculator';
import { nonNegative, roundRupees, sumRupees } from './money';

/** Default assumptions used when none are supplied. */
export function defaultReturnAssumptions(): ReturnAssumptions {
  return { ...DEFAULT_RETURN_ASSUMPTIONS };
}

/** Validate an allocation: weights 0-100 and sum to 100. */
export function validateAllocation(
  allocation: AllocationWeight[],
): { valid: boolean; problems: string[] } {
  const problems: string[] = [];
  if (!allocation || allocation.length === 0) {
    problems.push('allocation must not be empty');
    return { valid: false, problems };
  }
  for (const w of allocation) {
    if (!Number.isFinite(w.weight) || w.weight < 0 || w.weight > 100) {
      problems.push(
        `weight for ${w.assetClass} must be between 0 and 100, got ${w.weight}`,
      );
    }
  }
  const total = sumRupees(...allocation.map((w) => w.weight));
  if (Math.abs(total - 100) > 0.01) {
    problems.push(`allocation weights must sum to 100, got ${total}`);
  }
  return { valid: problems.length === 0, problems };
}

/**
 * Project the future value of current savings and recurring contributions
 * under a given allocation and return assumptions.
 *
 * @param targetAmount optional inflation-adjusted target; when provided,
 *   surplus and shortfall are computed against it.
 * @param contributionMonths override the number of monthly contributions
 *   (defaults to horizonMonths). Used for scenarios such as job loss where
 *   contributions pause for a period.
 */
export function projectValue(
  input: GoalInput,
  allocation: AllocationWeight[],
  returnAssumptions: ReturnAssumptions = defaultReturnAssumptions(),
  targetAmount?: number,
  contributionMonths: number = input.horizonMonths,
): ProjectionResult {
  const { valid, problems } = validateAllocation(allocation);
  if (!valid) {
    throw new Error(`Invalid allocation: ${problems.join('; ')}`);
  }

  const horizonYears = input.horizonMonths / 12;
  const nMonths = Math.max(0, contributionMonths);

  let fvSavings = 0;
  let fvContrib = 0;
  // Initialise every asset class with zero so the record is complete even
  // before the loop fills in the allocated classes.
  const byAssetClass: Record<AssetClass, ProjectionByAssetClass> = Object.fromEntries(
    ASSET_CLASSES.map((ac) => [ac, { futureValueOfSavings: 0, futureValueOfContributions: 0, total: 0 }]),
  ) as Record<AssetClass, ProjectionByAssetClass>;

  for (const { assetClass, weight } of allocation) {
    const w = weight / 100;
    const annualRate = returnAssumptions[assetClass];
    if (annualRate === undefined) {
      throw new Error(`No return assumption for asset class ${assetClass}`);
    }
    const monthlyRate = monthlyEffectiveRate(annualRate);

    // Lump-sum savings compounds annually for horizonYears.
    const savingsFV =
      input.currentSavings * w * Math.pow(1 + annualRate / 100, horizonYears);
    // Recurring contributions: end-of-month annuity at the class monthly rate.
    const contribFV = annuityFutureValue(
      input.monthlyContributionCapacity * w,
      monthlyRate,
      nMonths,
    );

    const total = savingsFV + contribFV;
    fvSavings += savingsFV;
    fvContrib += contribFV;
    byAssetClass[assetClass] = {
      futureValueOfSavings: roundRupees(savingsFV),
      futureValueOfContributions: roundRupees(contribFV),
      total: roundRupees(total),
    };
  }

  // Round only at output boundaries.
  const futureValueOfSavings = roundRupees(fvSavings);
  const futureValueOfContributions = roundRupees(fvContrib);
  const totalProjectedValue = roundRupees(fvSavings + fvContrib);

  const target = targetAmount ? roundRupees(targetAmount) : 0;
  const surplus = nonNegative(totalProjectedValue - target);
  const shortfall = nonNegative(target - totalProjectedValue);

  // Fill in any asset classes not present in the allocation with zeros.
  for (const assetClass of ASSET_CLASSES) {
    if (!byAssetClass[assetClass]) {
      byAssetClass[assetClass] = {
        futureValueOfSavings: 0,
        futureValueOfContributions: 0,
        total: 0,
      };
    }
  }

  return {
    futureValueOfSavings,
    futureValueOfContributions,
    totalProjectedValue,
    targetAmount: target,
    surplus,
    shortfall,
    monthlyContribution: roundRupees(input.monthlyContributionCapacity),
    horizonMonths: input.horizonMonths,
    assumptions: {
      returnAssumptions,
      allocation,
      compounding: 'annual',
      contributionTiming: 'end-of-month',
      monthlyRateDerivation:
        'monthlyEffective = (1 + annualEffective)^(1/12) - 1',
      taxesFeesExcluded: true,
    },
    byAssetClass,
  };
}
