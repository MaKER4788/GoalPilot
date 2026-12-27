/**
 * money.ts — decimal-safe monetary helpers.
 *
 * Convention (documented explicitly, per Plan §4.2/§4.3):
 *   - All monetary values are rupees with up to 2 decimal places (paise).
 *   - Values are rounded to the nearest paise at every output boundary.
 *   - Intermediate rate math (pow, annuity factors) runs in floating point;
 *     rounding happens only when a value is stored/returned. This avoids
 *     silent float drift while staying dependency-free.
 *
 * This is the "round to nearest paise" decimal-safe approach named in Plan §4.2.
 */

export type Rupees = number; // rupees, 2 dp

export function toPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

export function toRupees(paise: number): number {
  return Math.round(paise) / 100;
}

/** Round a rupee value to the nearest paise (2 decimal places). */
export function roundRupees(rupees: number): Rupees {
  if (!Number.isFinite(rupees)) {
    throw new Error(`Non-finite monetary value: ${rupees}`);
  }
  return toRupees(toPaise(rupees));
}

/** Sum rupee values, rounding the result to the nearest paise. */
export function sumRupees(...values: number[]): Rupees {
  return roundRupees(values.reduce((acc, v) => acc + (Number.isFinite(v) ? v : 0), 0));
}

/** Clamp a rupee value to be non-negative. */
export function nonNegative(rupees: number): Rupees {
  return roundRupees(Math.max(0, rupees));
}
