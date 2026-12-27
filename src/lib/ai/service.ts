/**
 * ai/service.ts — AI integration layer.
 *
 * AI is a separate service and may never calculate financial projections or
 * set allocation percentages (Plan §2.3 rules 1 & 2). It only explains
 * structured engine outputs. When a real LLM is unavailable, a deterministic
 * fallback explanation is used so AI availability never affects core
 * calculations (Plan §2.3 requirement, §7 fallback behaviour).
 *
 * To wire a real LLM, set ANTHROPIC_API_KEY (or implement your provider) in
 * the interpretGoal / explainPlan functions below and keep the fallback as
 * the failure path. The engine outputs remain the source of truth.
 */

import {
  explainTarget,
  explainFeasibility,
  explainAllocation,
  fallbackExplanation,
  type GoalInput,
  type TargetResult,
  type ProjectionResult,
  type FeasibilityResult,
  type AllocationProposal,
} from '@/lib/allocation-engine';

export type InterpretGoalOutput = {
  currentPrice?: number;
  horizonMonths?: number;
  currentSavings?: number;
  monthlyContributionCapacity?: number;
  annualInflationRate?: number;
  riskCapacity?: 'LOW' | 'MODERATE' | 'HIGH';
  title?: string;
  description?: string;
  confidence?: 'low' | 'medium' | 'high';
};

/**
 * Interpret a natural-language goal into structured fields.
 * Fallback: returns empty fields so the user fills them in explicitly (the
 * user must confirm extracted values before saving — Plan §7).
 */
export async function interpretGoal(
  text: string,
): Promise<InterpretGoalOutput> {
  // No LLM key configured → deterministic fallback. The user must confirm
  // values before saving, so returning empty fields is the safe default.
  const t = (text || '').toLowerCase();

  let horizonMonths: number | undefined;
  const monthMatch = t.match(/(\d+)\s*(months?|mo)\b/);
  const yearMatch = t.match(/(\d+)\s*(years?|yrs?)\b/);
  if (monthMatch) horizonMonths = parseInt(monthMatch[1], 10);
  else if (yearMatch) horizonMonths = parseInt(yearMatch[1], 10) * 12;

  let annualInflationRate: number | undefined;
  const inflationMatch = t.match(/(\d+(?:\.\d+)?)\s*%\s*(inflation)?/);
  if (inflationMatch) annualInflationRate = parseFloat(inflationMatch[1]);

  let currentPrice: number | undefined;
  const priceMatch = t.match(/(?:worth|of|for|₹|rs?\.?)\s*([\d,]+(?:\.\d+)?)/);
  if (priceMatch) currentPrice = parseFloat(priceMatch[1].replace(/,/g, ''));

  let riskCapacity: 'LOW' | 'MODERATE' | 'HIGH' | undefined;
  if (t.includes('high risk') || t.includes('aggressive')) riskCapacity = 'HIGH';
  else if (t.includes('low risk') || t.includes('conservative'))
    riskCapacity = 'LOW';
  else riskCapacity = 'MODERATE';

  return {
    currentPrice,
    horizonMonths,
    currentSavings: undefined,
    monthlyContributionCapacity: undefined,
    annualInflationRate,
    riskCapacity,
    confidence: 'low',
  };
}

/**
 * Explain a plan using structured engine outputs.
 * Falls back to the deterministic explanation-builder.
 */
export async function explainPlan({
  input,
  target,
  projection,
  feasibility,
  proposal,
}: {
  input: GoalInput;
  target: TargetResult;
  projection: ProjectionResult;
  feasibility: FeasibilityResult;
  proposal: AllocationProposal;
}): Promise<string> {
  // Try the deterministic fallback (always available, never invents values).
  const parts: string[] = [];
  parts.push(explainTarget(input, target));
  parts.push(explainFeasibility(input, projection, feasibility));
  parts.push(explainAllocation(proposal));
  return parts.join('\n\n');
}

export { fallbackExplanation };
