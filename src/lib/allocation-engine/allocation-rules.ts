/**
 * allocation-rules.ts — deterministic allocation policy.
 *
 * Produces an asset-class allocation from the user's risk capacity, goal
 * horizon, and feasibility state. The policy is deterministic: the same
 * inputs always yield the same weights (Plan §4.5).
 *
 * Rules enforced:
 *   - Weights sum to 100 (Plan §2.3 rule 3).
 *   - Short horizons exclude equity (capital preservation — Plan §4.5).
 *   - A shortfall never triggers a higher-risk allocation (Plan §2.3 rule 5).
 *   - Every proposal carries reason codes and requires user approval
 *     (Plan §2.3 rules 6 & 7).
 */

import type {
  AllocationProposal,
  AllocationWeight,
  FeasibilityResult,
  GoalInput,
  ReturnAssumptions,
  RiskCapacity,
} from './types';
import {
  POLICY_TEMPLATES,
  horizonBand,
  DEFAULT_RETURN_ASSUMPTIONS,
} from './constants';
import {
  enforceCapitalPreservation,
  assertValidAllocation,
  maxEquityPercent,
} from './risk-constraints';
import { roundRupees } from './money';

function reasonCode(horizonMonths: number, riskCapacity: RiskCapacity, shortfall: number): string[] {
  const codes: string[] = [];
  const band = horizonBand(horizonMonths);
  codes.push(`HORIZON_${band}`);
  codes.push(`RISK_CAPACITY_${riskCapacity}`);
  if (maxEquityPercent(riskCapacity, horizonMonths) === 0) {
    codes.push('EQUITY_EXCLUDED_SHORT_HORIZON');
  }
  if (shortfall > 0) {
    codes.push('SHORTFALL_PRESENT');
  } else {
    codes.push('SURPLUS_OR_ON_TRACK');
  }
  if (band === 'SHORT') {
    codes.push('CAPITAL_PRESERVATION');
  }
  return codes;
}

function buildRationale(
  band: string,
  riskCapacity: RiskCapacity,
  weights: AllocationWeight[],
  shortfall: number,
): string {
  const nonZero = weights.filter((w) => w.weight > 0);
  const parts = nonZero.map((w) => `${w.weight}% ${w.assetClass}`).join(', ');
  let riskNote = '';
  if (riskCapacity === 'LOW') {
    riskNote = 'Conservative posture prioritising capital preservation.';
  } else if (riskCapacity === 'MODERATE') {
    riskNote = 'Balanced posture mixing stability with some growth assets.';
  } else {
    riskNote = 'Growth-oriented posture with a higher equity share.';
  }
  const shortfallNote =
    shortfall > 0
      ? ' Note: a shortfall is reported, but per policy it does not trigger a shift to riskier assets.'
      : '';
  return `Allocation for a ${band.toLowerCase()}-horizon goal with ${riskCapacity} risk capacity: ${parts}. ${riskNote}${shortfallNote}`;
}

function buildRiskLimitations(
  riskCapacity: RiskCapacity,
  horizonMonths: number,
  weights: AllocationWeight[],
): string[] {
  const limitations: string[] = [];
  const equity = weights.find((w) => w.assetClass === 'EQUITY');
  if (equity && equity.weight > 0) {
    limitations.push(
      `Equity is market-dependent; actual returns may differ materially from the assumed rate.`,
    );
  }
  if (horizonMonths < 12) {
    limitations.push(
      'Short horizon: no equity exposure, as markets may not recover before the deadline.',
    );
  }
  if (riskCapacity === 'LOW') {
    limitations.push(
      'Low risk capacity: weighted toward savings and debt; lower expected long-term growth.',
    );
  }
  limitations.push(
    'This is a hypothetical educational simulation, not a personal investment recommendation or a promise of returns.',
  );
  return limitations;
}

/**
 * Propose a deterministic allocation for the given goal and feasibility state.
 */
export function proposeAllocation(
  goalInput: GoalInput,
  feasibility: FeasibilityResult,
  returnAssumptions: ReturnAssumptions = DEFAULT_RETURN_ASSUMPTIONS,
): AllocationProposal {
  const { horizonMonths, riskCapacity } = goalInput;
  const band = horizonBand(horizonMonths);
  const template = POLICY_TEMPLATES[band][riskCapacity];

  // Apply capital-preservation constraints (safety net; templates already comply).
  const weights = enforceCapitalPreservation(template, riskCapacity, horizonMonths);
  assertValidAllocation(weights);

  const shortfall = feasibility.shortfall;
  const codes = reasonCode(horizonMonths, riskCapacity, shortfall);
  const rationale = buildRationale(band, riskCapacity, weights, shortfall);
  const riskLimitations = buildRiskLimitations(riskCapacity, horizonMonths, weights);

  const totalWeight = roundRupees(weights.reduce((a, b) => a + b.weight, 0));

  return {
    weights,
    rationale,
    expectedAssumptions: returnAssumptions,
    riskLimitations,
    reasonCodes: codes,
    requiresApproval: true,
    totalWeight,
  };
}
