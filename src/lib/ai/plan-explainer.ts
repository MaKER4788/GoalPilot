/**
 * ai/plan-explainer.ts — Explain deterministic engine outputs via AI.
 *
 * Tries a real LLM when ANTHROPIC_API_KEY is configured; otherwise uses the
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

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_MODEL = 'claude-3-5-sonnet-20241022';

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
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;

  try {
    const res = await fetch(ANTHROPIC_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: ANTHROPIC_MODEL,
        max_tokens: 800,
        system: PLAN_EXPLAINER_SYSTEM_PROMPT,
        messages: [
          {
            role: 'user',
            content: JSON.stringify(input, null, 2),
          },
        ],
      }),
    });

    if (!res.ok) return null;

    const data = await res.json();
    const textContent =
      data.content
        ?.filter((block: { type: string }) => block.type === 'text')
        ?.map((block: { type: string; text?: string }) => block.text)
        .join('') ?? '';

    const parsed = JSON.parse(textContent);
    return ExplainPlanOutputSchema.parse(parsed);
  } catch {
    return null;
  }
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
