/**
 * types.ts — shared types for the allocation engine.
 *
 * All monetary fields are rupees (2 dp). All rates are annual percentages
 * (e.g. 5 means 5%). Compounding is annual and effective (Plan §4.3).
 */
import type { Rupees } from './money';

export type RiskCapacity = 'LOW' | 'MODERATE' | 'HIGH';

export type AssetClass = 'SAVINGS' | 'DEBT' | 'EQUITY' | 'GOLD';

export const ASSET_CLASSES: AssetClass[] = ['SAVINGS', 'DEBT', 'EQUITY', 'GOLD'];

export type HorizonBand = 'SHORT' | 'MEDIUM' | 'LONG';

export type GoalInput = {
  currentPrice: number;
  deadline: string;
  horizonMonths: number;
  currentSavings: number;
  monthlyContributionCapacity: number;
  annualInflationRate: number;
  riskCapacity: RiskCapacity;
};

export type ReturnAssumptions = {
  /** Annual effective return, percent. */
  SAVINGS: number;
  /** Annual effective return, percent. */
  DEBT: number;
  /** Annual effective assumed return, percent. NOT a promise of returns. */
  EQUITY: number;
  /** Annual effective return, percent (optional asset class). */
  GOLD?: number;
};

export type AllocationWeight = {
  assetClass: AssetClass;
  /** Weight in percent (0-100). All weights in a proposal sum to 100. */
  weight: number;
};

export type TargetResult = {
  /** Inflation-adjusted target amount, rupees (2 dp). */
  targetAmount: Rupees;
  horizonYears: number;
  assumptions: {
    annualInflationRate: number;
    compounding: 'annual';
    formula: string;
  };
};

export type ProjectionByAssetClass = {
  /** Future value of the current savings allocated to this class. */
  futureValueOfSavings: Rupees;
  /** Future value of recurring contributions allocated to this class. */
  futureValueOfContributions: Rupees;
  total: Rupees;
};

export type ProjectionResult = {
  futureValueOfSavings: Rupees;
  futureValueOfContributions: Rupees;
  totalProjectedValue: Rupees;
  targetAmount: Rupees;
  surplus: Rupees;
  shortfall: Rupees;
  monthlyContribution: Rupees;
  horizonMonths: number;
  assumptions: {
    returnAssumptions: ReturnAssumptions;
    allocation: AllocationWeight[];
    compounding: 'annual';
    /** Contributions are made at the end of each month (ordinary annuity). */
    contributionTiming: 'end-of-month';
    /**
     * Monthly rate derived from each annual effective rate as
     * (1 + annualEffective)^(1/12) - 1. Annual effective and nominal monthly
     * rates are never silently mixed (Plan §4.3).
     */
    monthlyRateDerivation:
      | 'monthlyEffective = (1 + annualEffective)^(1/12) - 1';
    /** Taxes, fees and exit loads are excluded (disclosed, Plan §4.3). */
    taxesFeesExcluded: true;
  };
  /** Per-class breakdown (informational; components may not re-sum exactly due to paise rounding). */
  byAssetClass: Record<AssetClass, ProjectionByAssetClass>;
};

export type FeasibilityResult = {
  targetAmount: Rupees;
  projectedValue: Rupees;
  surplus: Rupees;
  shortfall: Rupees;
  /** Monthly contribution needed to reach the target exactly (if shortfall > 0). */
  requiredMonthlyContribution?: Rupees;
  isFeasible: boolean;
  assumptions: Record<string, unknown>;
};

export type AllocationProposal = {
  weights: AllocationWeight[];
  rationale: string;
  expectedAssumptions: ReturnAssumptions;
  riskLimitations: string[];
  reasonCodes: string[];
  requiresApproval: boolean;
  totalWeight: number;
};

export type ScenarioType =
  | 'MARKET_DIP'
  | 'MARKET_RALLY'
  | 'INFLATION_SHOCK'
  | 'REPO_RATE_REDUCTION'
  | 'INCOME_INCREASE'
  | 'JOB_LOSS';

export type ScenarioResult = {
  scenarioType: ScenarioType;
  inputSnapshot: PlanSnapshot;
  resultSnapshot: PlanSnapshot;
  comparison: {
    previous: PlanSnapshot;
    updated: PlanSnapshot;
    changes: string[];
  };
  explanation: string;
  /** Proposed allocation for the new scenario state (always requires approval). */
  proposedAllocation?: AllocationProposal;
  requiresApproval: boolean;
};

/** Snapshot of a complete plan state, used as scenario input (Plan §4.6). */
export type PlanSnapshot = {
  goalInput: GoalInput;
  allocation: AllocationWeight[];
  returnAssumptions: ReturnAssumptions;
  projection: ProjectionResult;
  feasibility: FeasibilityResult;
};

/** Internal input for feasibility / required-contribution math. */
export type FeasibilityInput = {
  targetAmount: number;
  projectedValue: number;
  monthlyContributionCapacity: number;
  currentSavings: number;
  horizonMonths: number;
  allocation: AllocationWeight[];
  returnAssumptions: ReturnAssumptions;
};
