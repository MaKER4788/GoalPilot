/**
 * ai/service.ts — AI integration layer orchestration.
 *
 * AI is a separate service and may never calculate financial projections or
 * set allocation percentages (Plan §2.3 rules 1 & 2). It only explains
 * structured engine outputs or suggests goal fields the user must confirm.
 * When a real LLM is unavailable (no ANTHROPIC_API_KEY, or API failure), a
 * deterministic fallback is used so AI availability never affects core
 * calculations (Plan §7 fallback behaviour).
 *
 * Every AI interaction is persisted to the AIInteraction table for auditability
 * (Plan §5 AIInteraction entity).
 */
import { db } from '@/lib/db';
import type { Prisma } from '@prisma/client';
import { interpretGoal as interpretGoalLLM } from './goal-interpreter';
import { explainPlan as explainPlanLLM } from './plan-explainer';
import { interpretScenario as interpretScenarioLLM } from './scenario-interpreter';
import type {
  InterpretGoalOutput,
  ExplainPlanOutput,
  InterpretScenarioOutput,
} from './schemas';
import type { ScenarioType } from '@/lib/allocation-engine';

async function recordAIInteraction({
  userId,
  interactionType,
  inputData,
  outputData,
}: {
  userId: string;
  interactionType: string;
  inputData: unknown;
  outputData: unknown;
}) {
  // Prisma lowercases the first character of model names: AIInteraction -> aIInteraction
  await (db as unknown as { aIInteraction: { create: (args: unknown) => Promise<unknown> } }).aIInteraction.create({
    data: {
      userId,
      interactionType,
      inputData: inputData as Prisma.InputJsonValue,
      outputData: outputData as Prisma.InputJsonValue,
    },
  });
}

export type InterpretGoalOutputTyped = InterpretGoalOutput;
export type ExplainPlanOutputTyped = ExplainPlanOutput;
export type InterpretScenarioOutputTyped = InterpretScenarioOutput;

/**
 * Interpret a natural-language goal into structured fields.
 * Falls back to deterministic extraction. User must confirm before saving.
 */
export async function interpretGoal({
  text,
  userId,
}: {
  text: string;
  userId: string;
}): Promise<InterpretGoalOutput> {
  const result = await interpretGoalLLM(text);
  await recordAIInteraction({
    userId,
    interactionType: 'GOAL_INTERPRETATION',
    inputData: { text },
    outputData: result,
  });
  return result;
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
  userId,
}: {
  input: unknown;
  target: unknown;
  projection: unknown;
  feasibility: unknown;
  proposal: unknown;
  userId: string;
}): Promise<ExplainPlanOutput> {
  const result = await explainPlanLLM({
    input,
    target,
    projection,
    feasibility,
    proposal,
  });
  await recordAIInteraction({
    userId,
    interactionType: 'PLAN_EXPLANATION',
    inputData: { input, target, projection, feasibility, proposal },
    outputData: result,
  });
  return result;
}

/**
 * Explain a scenario result using previous and updated snapshots.
 * Falls back to deterministic explanation.
 */
export async function interpretScenario({
  scenarioType,
  previous,
  updated,
  userId,
}: {
  scenarioType: string;
  previous: unknown;
  updated: unknown;
  userId: string;
}): Promise<InterpretScenarioOutput> {
  const result = await interpretScenarioLLM({
    scenarioType: scenarioType as ScenarioType,
    previous,
    updated,
  });
  await recordAIInteraction({
    userId,
    interactionType: 'SCENARIO_INTERPRETATION',
    inputData: { scenarioType, previous, updated },
    outputData: result,
  });
  return result;
}

export { fallbackExplanation } from '@/lib/allocation-engine';
