/**
 * scenario-engine.ts — economic and income scenario simulation (Plan §4.6).
 *
 * Each scenario:
 *   - takes an existing plan snapshot,
 *   - applies the scenario event,
 *   - recalculates target/projections where applicable,
 *   - generates updated feasibility results,
 *   - generates a proposed allocation (deterministic, requires approval),
 *   - compares previous and updated results,
 *   - returns an explanation payload.
 *
 * Scenario shocks are one-time, declared assumptions — never silent or
 * automatic (Plan §4.6 repo-rate note, §2.3 rule 5).
 */

import type {
  AllocationWeight,
  AssetClass,
  GoalInput,
  PlanSnapshot,
  ProjectionByAssetClass,
  ProjectionResult,
  ReturnAssumptions,
  ScenarioResult,
  ScenarioType,
} from './types';
import {
  SCENARIO_SHOCKS,
  REPO_RATE_REDUCTION_PP,
  INCOME_INCREASE_RATIO,
  JOB_LOSS_PAUSE_MONTHS,
} from './constants';
import { DEFAULT_RETURN_ASSUMPTIONS } from './constants';
import { calculateTarget } from './target-calculator';
import { projectValue } from './projection-engine';
import { evaluateFeasibility } from './feasibility-engine';
import { proposeAllocation } from './allocation-rules';
import { roundRupees, nonNegative } from './money';

function cloneGoalInput(input: GoalInput): GoalInput {
  return { ...input };
}

function cloneAssumptions(assumptions: ReturnAssumptions): ReturnAssumptions {
  return { ...assumptions };
}

/** Build a fresh PlanSnapshot from inputs/assumptions. */
function buildSnapshot(
  goalInput: GoalInput,
  allocation: AllocationWeight[],
  returnAssumptions: ReturnAssumptions,
): PlanSnapshot {
  const target = calculateTarget(goalInput);
  const projection = projectValue(
    goalInput,
    allocation,
    returnAssumptions,
    target.targetAmount,
  );
  const feasibility = evaluateFeasibility({
    targetAmount: target.targetAmount,
    projectedValue: projection.totalProjectedValue,
    monthlyContributionCapacity: goalInput.monthlyContributionCapacity,
    currentSavings: goalInput.currentSavings,
    horizonMonths: goalInput.horizonMonths,
    allocation,
    returnAssumptions,
  });
  return {
    goalInput,
    allocation,
    returnAssumptions,
    projection,
    feasibility,
  };
}

/**
 * Apply a one-time shock to a single asset class in a projection result.
 * Returns a new ProjectionResult with that class scaled and the total,
 * surplus and shortfall recomputed against the same target.
 */
function shockAssetClass(
  projection: ProjectionResult,
  assetClass: 'SAVINGS' | 'DEBT' | 'EQUITY' | 'GOLD',
  ratio: number, // e.g. -0.15 for a 15% fall
): ProjectionResult {
  const shocked = { ...projection } as ProjectionResult;
  const byClass = { ...projection.byAssetClass };
  const current = byClass[assetClass];
  if (!current) return projection;

  byClass[assetClass] = {
    futureValueOfSavings: roundRupees(current.futureValueOfSavings * (1 + ratio)),
    futureValueOfContributions: roundRupees(
      current.futureValueOfContributions * (1 + ratio),
    ),
    total: roundRupees(current.total * (1 + ratio)),
  };

  const totalProjectedValue = roundRupees(
    Object.values(byClass).reduce((sum, c) => sum + c.total, 0),
  );
  const target = projection.targetAmount;

  return {
    ...shocked,
    byAssetClass: byClass as Record<AssetClass, ProjectionByAssetClass>,
    totalProjectedValue,
    surplus: nonNegative(totalProjectedValue - target),
    shortfall: nonNegative(target - totalProjectedValue),
  };
}

/** Compare two numeric values into a human-readable change line. */
function rupeesChange(label: string, previous: number, updated: number): string {
  const diff = roundRupees(updated - previous);
  const sign = diff >= 0 ? '+' : '';
  return `${label}: ₹${previous.toLocaleString()} → ₹${updated.toLocaleString()} (${sign}₹${diff.toLocaleString()})`;
}

export function runScenario(
  snapshot: PlanSnapshot,
  scenarioType: ScenarioType,
): ScenarioResult {
  const previous = snapshot;
  const changes: string[] = [];
  let explanation = '';
  const updatedInput = cloneGoalInput(snapshot.goalInput);
  const updatedAssumptions = cloneAssumptions(snapshot.returnAssumptions);
  const updatedAllocation = [...snapshot.allocation];
  let updatedProjection = snapshot.projection;

  switch (scenarioType) {
    case 'MARKET_DIP': {
      const ratio = SCENARIO_SHOCKS.MARKET_DIP / 100; // -0.15
      updatedProjection = shockAssetClass(
        snapshot.projection,
        'EQUITY',
        ratio,
      );
      changes.push(
        'Equity market dips 15% — the equity portion of the projected corpus is worth 15% less.',
      );
      changes.push(
        rupeesChange(
          'Total projected value',
          previous.projection.totalProjectedValue,
          updatedProjection.totalProjectedValue,
        ),
      );
      explanation =
        'A 15% fall in equity reduces only the equity portion of your plan. '
        + 'Savings and debt are unaffected. Your goal target is unchanged; '
        + 'the shortfall may widen, which is reported for your review.';
      break;
    }

    case 'MARKET_RALLY': {
      const ratio = SCENARIO_SHOCKS.MARKET_RALLY / 100; // +0.25
      updatedProjection = shockAssetClass(
        snapshot.projection,
        'EQUITY',
        ratio,
      );
      changes.push(
        'Equity market rallies 25% — the equity portion of the projected corpus grows 25%.',
      );
      changes.push(
        rupeesChange(
          'Total projected value',
          previous.projection.totalProjectedValue,
          updatedProjection.totalProjectedValue,
        ),
      );
      explanation =
        'A 25% rise in equity grows only the equity portion of your plan. '
        + 'This is a hypothetical upside scenario, not a promise of returns.';
      break;
    }

    case 'INFLATION_SHOCK': {
      const previousRate = updatedInput.annualInflationRate;
      updatedInput.annualInflationRate = 10;
      const target = calculateTarget(updatedInput);
      updatedProjection = projectValue(
        updatedInput,
        updatedAllocation,
        updatedAssumptions,
        target.targetAmount,
      );
      changes.push(
        `Inflation shock: annual inflation revised from ${previousRate}% to 10%.`,
      );
      changes.push(
        rupeesChange(
          'Inflation-adjusted target',
          previous.projection.targetAmount,
          updatedProjection.targetAmount,
        ),
      );
      changes.push(
        rupeesChange(
          'Shortfall',
          previous.projection.shortfall,
          updatedProjection.shortfall,
        ),
      );
      explanation =
        'With inflation at 10%, the inflation-adjusted target rises. '
        + 'Your projected corpus is unchanged, so the shortfall may widen. '
        + 'Consider increasing your contribution or extending the deadline.';
      break;
    }

    case 'REPO_RATE_REDUCTION': {
      const previousDebt = updatedAssumptions.DEBT;
      // Declared assumption: repo rate reduction lowers the debt return
      // assumption by 0.5 percentage points. It is NOT automatically passed
      // through to every debt product (Plan §4.6).
      updatedAssumptions.DEBT = roundRupees(previousDebt - REPO_RATE_REDUCTION_PP);
      updatedProjection = projectValue(
        updatedInput,
        updatedAllocation,
        updatedAssumptions,
        previous.projection.targetAmount,
      );
      changes.push(
        `Repo rate reduction: debt return assumption reduced by ${REPO_RATE_REDUCTION_PP} percentage point (${previousDebt}% → ${updatedAssumptions.DEBT}%). Declared assumption — not passed through identically to every debt product.`,
      );
      changes.push(
        rupeesChange(
          'Total projected value',
          previous.projection.totalProjectedValue,
          updatedProjection.totalProjectedValue,
        ),
      );
      explanation =
        'A lower repo rate is modelled as a 0.5 percentage-point reduction in '
        + 'the assumed debt return. Other debt products may respond differently; '
        + 'this is a declared assumption, not a product-level forecast.';
      break;
    }

    case 'INCOME_INCREASE': {
      const previousCapacity = updatedInput.monthlyContributionCapacity;
      updatedInput.monthlyContributionCapacity = roundRupees(
        previousCapacity * INCOME_INCREASE_RATIO,
      );
      updatedProjection = projectValue(
        updatedInput,
        updatedAllocation,
        updatedAssumptions,
        previous.projection.targetAmount,
      );
      changes.push(
        `Income increase: monthly contribution capacity rises 20% (₹${previousCapacity.toLocaleString()} → ₹${updatedInput.monthlyContributionCapacity.toLocaleString()}).`,
      );
      changes.push(
        rupeesChange(
          'Total projected value',
          previous.projection.totalProjectedValue,
          updatedProjection.totalProjectedValue,
        ),
      );
      changes.push(
        rupeesChange(
          'Shortfall',
          previous.projection.shortfall,
          updatedProjection.shortfall,
        ),
      );
      explanation =
        'A 20% salary increase raises how much you can contribute each month. '
        + 'The extra contributions grow over the remaining horizon, which can '
        + 'close or reduce a shortfall without taking on more risk.';
      break;
    }

    case 'JOB_LOSS': {
      const pauseMonths = JOB_LOSS_PAUSE_MONTHS;
      const contributionMonths = Math.max(
        0,
        updatedInput.horizonMonths - pauseMonths,
      );
      updatedProjection = projectValue(
        updatedInput,
        updatedAllocation,
        updatedAssumptions,
        previous.projection.targetAmount,
        contributionMonths,
      );
      changes.push(
        `Job loss: contributions paused for ${pauseMonths} months (${contributionMonths} contributing months remain).`,
      );
      changes.push(
        rupeesChange(
          'Total projected value',
          previous.projection.totalProjectedValue,
          updatedProjection.totalProjectedValue,
        ),
      );
      changes.push(
        rupeesChange(
          'Shortfall',
          previous.projection.shortfall,
          updatedProjection.shortfall,
        ),
      );
      explanation =
        'Contributions stop for two months, reducing the future value of your '
        + 'recurring savings. Your current savings continue to compound. The '
        + 'shortfall may widen; resume contributions as soon as possible.';
      break;
    }

    default:
      throw new Error(`Unknown scenario type: ${scenarioType}`);
  }

  const updatedFeasibility = evaluateFeasibility({
    targetAmount: updatedProjection.targetAmount,
    projectedValue: updatedProjection.totalProjectedValue,
    monthlyContributionCapacity: updatedInput.monthlyContributionCapacity,
    currentSavings: updatedInput.currentSavings,
    horizonMonths: updatedInput.horizonMonths,
    allocation: updatedAllocation,
    returnAssumptions: updatedAssumptions,
  });

  // Deterministic re-proposal for the new state. Per Plan §2.3 rule 5, the
  // shortfall alone never drives a riskier allocation here — risk capacity and
  // horizon drive the policy, so weights may be unchanged.
  const proposedAllocation = proposeAllocation(
    updatedInput,
    updatedFeasibility,
    updatedAssumptions,
  );

  const resultSnapshot: PlanSnapshot = {
    goalInput: updatedInput,
    allocation: updatedAllocation,
    returnAssumptions: updatedAssumptions,
    projection: updatedProjection,
    feasibility: updatedFeasibility,
  };

  return {
    scenarioType,
    inputSnapshot: previous,
    resultSnapshot,
    comparison: {
      previous,
      updated: resultSnapshot,
      changes,
    },
    explanation,
    proposedAllocation,
    requiresApproval: true,
  };
}

export function defaultScenarioInput(goalInput: GoalInput): PlanSnapshot {
  const allocation = proposeAllocation(
    goalInput,
    { targetAmount: 0, projectedValue: 0, surplus: 0, shortfall: 0, isFeasible: false, assumptions: {} },
    DEFAULT_RETURN_ASSUMPTIONS,
  ).weights;
  return buildSnapshot(goalInput, allocation, DEFAULT_RETURN_ASSUMPTIONS);
}
