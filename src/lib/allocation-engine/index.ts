/**
 * index.ts — public API of the allocation engine.
 *
 * The financial engine is independent of the AI service (Plan §2.3 rule 10,
 * §7). AI may explain outputs but never calculate them or set allocations.
 */

export type {
  RiskCapacity,
  AssetClass,
  HorizonBand,
  GoalInput,
  ReturnAssumptions,
  AllocationWeight,
  TargetResult,
  ProjectionResult,
  ProjectionByAssetClass,
  FeasibilityResult,
  FeasibilityInput,
  AllocationProposal,
  ScenarioType,
  ScenarioResult,
  PlanSnapshot,
} from './types';

export {
  validateGoalInput,
  calculateTarget,
} from './target-calculator';

export {
  monthlyEffectiveRate,
  annuityFutureValue,
} from './contribution-calculator';

export {
  defaultReturnAssumptions,
  validateAllocation,
  projectValue,
} from './projection-engine';

export {
  blendedAnnualRate,
  evaluateFeasibility,
  assessGoal,
} from './feasibility-engine';

export {
  maxEquityPercent,
  assertValidAllocation,
  enforceCapitalPreservation,
  validateRiskCapacity,
  validateAssetClass,
} from './risk-constraints';

export {
  proposeAllocation,
} from './allocation-rules';

export {
  runScenario,
  defaultScenarioInput,
} from './scenario-engine';

export {
  explainTarget,
  explainFeasibility,
  explainAllocation,
  fallbackExplanation,
} from './explanation-builder';

export {
  POLICY_TEMPLATES,
  horizonBand,
  DEFAULT_RETURN_ASSUMPTIONS,
  SCENARIO_SHOCKS,
  REPO_RATE_REDUCTION_PP,
  INCOME_INCREASE_RATIO,
  JOB_LOSS_PAUSE_MONTHS,
} from './constants';
