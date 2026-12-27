/**
 * contribution-calculator.ts — future value of recurring contributions.
 *
 * Convention (Plan §4.3):
 *   - Contributions are made at the END of each month (ordinary annuity).
 *   - Each annual effective rate is converted to a monthly effective rate as
 *     monthlyRate = (1 + annualEffective)^(1/12) - 1.
 *     Annual effective and nominal monthly rates are never silently mixed.
 *   - There is exactly one contribution per month for horizonMonths months.
 */

import { roundRupees } from './money';

/** Derive a monthly effective rate from an annual effective rate (percent). */
export function monthlyEffectiveRate(annualEffectivePercent: number): number {
  return Math.pow(1 + annualEffectivePercent / 100, 1 / 12) - 1;
}

/**
 * Future value of an ordinary annuity: end-of-month payments of `pmt`
 * for `n` months at `monthlyRate` (decimal, e.g. 0.005).
 */
export function annuityFutureValue(
  pmt: number,
  monthlyRate: number,
  n: number,
): number {
  if (!Number.isFinite(pmt) || pmt < 0) {
    throw new Error(`pmt must be a non-negative number, got ${pmt}`);
  }
  if (!Number.isFinite(n) || n < 0) {
    throw new Error(`n must be a non-negative number, got ${n}`);
  }
  if (n === 0 || pmt === 0) return 0;
  if (Math.abs(monthlyRate) < 1e-12) {
    // Zero-interest annuity: simple sum of contributions.
    return roundRupees(pmt * n);
  }
  const factor = (Math.pow(1 + monthlyRate, n) - 1) / monthlyRate;
  return roundRupees(pmt * factor);
}
