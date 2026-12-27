/**
 * constants.ts — default financial assumptions and deterministic policy
 * templates. These are configurable defaults, not guarantees (Plan §4.5,
 * §2.3 rule 10: never promise returns).
 */

import type { AllocationWeight, ReturnAssumptions, RiskCapacity } from './types';

// ---------------------------------------------------------------------------
// Default return assumptions (annual effective, percent).
// Aarav case (Plan §10): savings 3%, debt 7%. Equity is market-dependent;
// we use a disclosed assumed rate only for simulation purposes.
// ---------------------------------------------------------------------------

export const DEFAULT_RETURN_ASSUMPTIONS: ReturnAssumptions = {
  SAVINGS: 3,
  DEBT: 7,
  EQUITY: 12,
  GOLD: 8,
};

// ---------------------------------------------------------------------------
// Horizon bands (months).
// ---------------------------------------------------------------------------

export function horizonBand(horizonMonths: number): 'SHORT' | 'MEDIUM' | 'LONG' {
  if (horizonMonths < 12) return 'SHORT';
  if (horizonMonths <= 36) return 'MEDIUM';
  return 'LONG';
}

// ---------------------------------------------------------------------------
// Deterministic allocation policy templates (weights sum to 100).
//
// Capital preservation is favoured for short horizons. Equity is never
// assigned for short-term goals (rule: shortfall must not trigger higher
// risk, and short horizons need capital preservation — Plan §4.5,
// §2.3 rules 3 & 5).
// ---------------------------------------------------------------------------

type PolicyTemplate = Record<RiskCapacity, AllocationWeight[]>;

const SHORT_TERM: PolicyTemplate = {
  LOW: [
    { assetClass: 'SAVINGS', weight: 80 },
    { assetClass: 'DEBT', weight: 20 },
    { assetClass: 'EQUITY', weight: 0 },
    { assetClass: 'GOLD', weight: 0 },
  ],
  MODERATE: [
    { assetClass: 'SAVINGS', weight: 60 },
    { assetClass: 'DEBT', weight: 40 },
    { assetClass: 'EQUITY', weight: 0 },
    { assetClass: 'GOLD', weight: 0 },
  ],
  HIGH: [
    { assetClass: 'SAVINGS', weight: 40 },
    { assetClass: 'DEBT', weight: 60 },
    { assetClass: 'EQUITY', weight: 0 },
    { assetClass: 'GOLD', weight: 0 },
  ],
};

const MEDIUM_TERM: PolicyTemplate = {
  LOW: [
    { assetClass: 'SAVINGS', weight: 30 },
    { assetClass: 'DEBT', weight: 70 },
    { assetClass: 'EQUITY', weight: 0 },
    { assetClass: 'GOLD', weight: 0 },
  ],
  MODERATE: [
    { assetClass: 'SAVINGS', weight: 20 },
    { assetClass: 'DEBT', weight: 50 },
    { assetClass: 'EQUITY', weight: 30 },
    { assetClass: 'GOLD', weight: 0 },
  ],
  HIGH: [
    { assetClass: 'SAVINGS', weight: 10 },
    { assetClass: 'DEBT', weight: 40 },
    { assetClass: 'EQUITY', weight: 50 },
    { assetClass: 'GOLD', weight: 0 },
  ],
};

const LONG_TERM: PolicyTemplate = {
  LOW: [
    { assetClass: 'SAVINGS', weight: 20 },
    { assetClass: 'DEBT', weight: 60 },
    { assetClass: 'EQUITY', weight: 20 },
    { assetClass: 'GOLD', weight: 0 },
  ],
  MODERATE: [
    { assetClass: 'SAVINGS', weight: 10 },
    { assetClass: 'DEBT', weight: 40 },
    { assetClass: 'EQUITY', weight: 40 },
    { assetClass: 'GOLD', weight: 10 },
  ],
  HIGH: [
    { assetClass: 'SAVINGS', weight: 0 },
    { assetClass: 'DEBT', weight: 30 },
    { assetClass: 'EQUITY', weight: 60 },
    { assetClass: 'GOLD', weight: 10 },
  ],
};

export const POLICY_TEMPLATES: Record<'SHORT' | 'MEDIUM' | 'LONG', PolicyTemplate> = {
  SHORT: SHORT_TERM,
  MEDIUM: MEDIUM_TERM,
  LONG: LONG_TERM,
};

// ---------------------------------------------------------------------------
// Scenario shocks (percent, one-time).
// ---------------------------------------------------------------------------

export const SCENARIO_SHOCKS: Record<string, number> = {
  MARKET_DIP: -15,   // equity falls 15%
  MARKET_RALLY: 25,  // equity rises 25%
};

// Repo rate reduction: 0.5 percentage points (declared assumption, Plan §4.6).
export const REPO_RATE_REDUCTION_PP = 0.5;

// Income increase: salary / contribution capacity rises by 20%.
export const INCOME_INCREASE_RATIO = 1.2;

// Job loss: contributions pause for 2 months.
export const JOB_LOSS_PAUSE_MONTHS = 2;
