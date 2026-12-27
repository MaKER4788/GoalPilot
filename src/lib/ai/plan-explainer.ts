/**
 * ai/plan-explainer.ts — Explain deterministic engine outputs via AI.
 *
 * Tries a real LLM (Google Gemini via GOOGLE_API_KEY/GEMINI_API_KEY, or
 * Anthropic via ANTHROPIC_API_KEY) when configured; otherwise uses the
 * deterministic explanation-builder as fallback. Output is Zod-validated.
 * AI never invents financial values or overrides calculation results — it
 * only restates engine outputs (Plan §2.3 rules 1 & 2, §7).
 */
import {
  ExplainPlanInputSchema,
  ExplainPlanOutputSchema,
  type ExplainPlanInput,
  type ExplainPlanOutput,
} from './schemas';
import {
  explainTarget,
  explainFeasibility,
  explainAllocation,
  type GoalInput,
  type TargetResult,
  type ProjectionResult,
  type FeasibilityResult,
  type AllocationProposal,
} from '@/lib/allocation-engine';
import { PLAN_EXPLAINER_SYSTEM_PROMPT } from './prompts';
import { complete } from './llm-client';

/** Deterministic fallback — restates engine outputs, never invents values. */
function deterministicExplain(input: ExplainPlanInput): string {
  return [
    explainTarget(input.input as GoalInput, input.target as TargetResult),
    explainFeasibility(
      input.input as GoalInput,
      input.projection as ProjectionResult,
      input.feasibility as FeasibilityResult,
    ),
    explainAllocation(input.proposal as AllocationProposal),
  ].join('\n\n');
}

async function llmExplain(
  input: ExplainPlanInput,
): Promise<ExplainPlanOutput | null> {
  const textContent = await complete(
    PLAN_EXPLAINER_SYSTEM_PROMPT,
    JSON.stringify(input, null, 2),
  );
  if (!textContent) return null;

  const parsed = JSON.parse(textContent);
  return ExplainPlanOutputSchema.parse(parsed);
}

export async function explainPlan(
  input: ExplainPlanInput,
): Promise<ExplainPlanOutput> {
  const validatedInput = ExplainPlanInputSchema.parse(input);

  const llmResult = await llmExplain(validatedInput);
  if (llmResult) return llmResult;

  // Deterministic fallback — always available, never invents values.
  const explanation = deterministicExplain(validatedInput);
  return ExplainPlanOutputSchema.parse({
    explanation,
  });
}
