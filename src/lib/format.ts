/**
 * lib/format.ts — presentation formatting helpers.
 *
 * Prisma Decimal money fields arrive as Decimal.js objects in server
 * components; coerce them to plain numbers before formatting.
 */

/** Coerce a Decimal/number/string to a plain JS number. */
export function num(v: unknown): number {
  if (v === null || v === undefined) return 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'string') return parseFloat(v) || 0;
  if (
    typeof v === 'object' &&
    typeof (v as { toNumber: () => number }).toNumber === 'function'
  ) {
    return (v as { toNumber: () => number }).toNumber();
  }
  return Number(v) || 0;
}

/** Format rupees with Indian grouping: ₹1,32,300. */
export function formatRupees(v: unknown): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num(v));
}

/** Format a percent without trailing decimals unless needed. */
export function formatPercent(v: unknown): string {
  return `${num(v)}%`;
}
