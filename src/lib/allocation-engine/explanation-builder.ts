/**
 * explanation-builder.ts — deterministic, human-readable explanations of
 * engine outputs. Used directly and as the fallback when the AI service is
 * unavailable (Plan §7: deterministic fallback explanation).
 *
 * These explanations never invent financial values — they only restate
 * values produced by the financial engine (Plan §2.3 rule 1, §7).
 */

import type {
  FeasibilityResult,
  GoalInput,
  AllocationProposal,
  ProjectionResult,
  TargetResult,
} from './types';

function rupees(n: number): string {
  return Math.round(n).toLocaleString('en-IN');
}

/** Explain the inflation-adjusted target calculation. */
export function explainTarget(
  input: GoalInput,
  target: TargetResult,
): string {
  return [
    `Your goal costs ₹${rupees(input.currentPrice)} today.`,
    `With ${input.annualInflationRate}% annual inflation compounded annually over ${input.horizonMonths} months (${target.horizonYears.toFixed(2)} years), the inflation-adjusted target is ₹${rupees(target.targetAmount)}.`,
    `Formula: Future Target = Current Price × (1 + Annual Inflation Rate)^Years.`,
  ].join(' ');
}

/** Explain the projection and feasibility. */
export function explainFeasibility(
  input: GoalInput,
  projection: ProjectionResult,
  feasibility: FeasibilityResult,
): string {
  const lines: string[] = [];
  lines.push(
    `Projected value at goal date: ₹${rupees(projection.totalProjectedValue)}, ` +
      `built from ₹${rupees(projection.futureValueOfSavings)} of current savings and ` +
      `₹${rupees(projection.futureValueOfContributions)} of contributions ` +
      `(₹${rupees(input.monthlyContributionCapacity)}/month for ${input.horizonMonths} months).`,
  );
  if (feasibility.isFeasible) {
    lines.push(
      `You are on track: projected value meets the ₹${rupees(feasibility.targetAmount)} target with ₹${rupees(feasibility.surplus)} to spare.`,
    );
  } else {
    lines.push(
      `Shortfall: ₹${rupees(feasibility.shortfall)}. You would need about ₹${rupees(feasibility.requiredMonthlyContribution ?? 0)}/month (at the assumed blended return) to reach the target exactly, versus your capacity of ₹${rupees(input.monthlyContributionCapacity)}/month.`,
    );
  }
  lines.push(
    'Assumes annual compounding, end-of-month contributions, and excludes taxes/fees. Returns are assumptions, not guarantees.',
  );
  return lines.join(' ');
}

/** Explain an allocation proposal. */
export function explainAllocation(proposal: AllocationProposal): string {
  const weights = proposal.weights
    .filter((w) => w.weight > 0)
    .map((w) => `${w.weight}% ${w.assetClass}`)
    .join(', ');
  return [
    `Proposed allocation (totals ${proposal.totalWeight}%): ${weights}.`,
    proposal.rationale,
    'Risk limitations: ' + proposal.riskLimitations.join(' '),
    'Reason codes: ' + proposal.reasonCodes.join(', '),
    'This proposal requires your approval before it becomes active.',
  ].join(' ');
}

/** Fallback explanation when the AI service is unavailable. */
export function fallbackExplanation(
  kind: 'target',
  input: GoalInput,
  target: TargetResult,
): string;
export function fallbackExplanation(
  kind: 'feasibility',
  input: GoalInput,
  projection: ProjectionResult,
  feasibility: FeasibilityResult,
): string;
export function fallbackExplanation(
  kind: 'allocation',
  proposal: AllocationProposal,
): string;
export function fallbackExplanation(
  kind: string,
  ...args: unknown[]
): string {
  switch (kind) {
    case 'target':
      return explainTarget(args[0] as GoalInput, args[1] as TargetResult);
    case 'feasibility':
      return explainFeasibility(
        args[0] as GoalInput,
        args[1] as ProjectionResult,
        args[2] as FeasibilityResult,
      );
    case 'allocation':
      return explainAllocation(args[0] as AllocationProposal);
    default:
      return 'No explanation available.';
  }
}
