/**
 * ai/scenario-interpreter.ts — Explain scenario results via AI.
 *
 * Tries a real LLM when ANTHROPIC_API_KEY is configured; otherwise uses a
 * deterministic explanation built from the previous/updated snapshots. Output
 * is Zod-validated. AI never invents financial values or overrides calculation
 * results (Plan §2.3 rules 1 & 2, §7).
 */
import {
  InterpretScenarioInputSchema,
  InterpretScenarioOutputSchema,
  type InterpretScenarioInput,
  type InterpretScenarioOutput,
} from './schemas';
import { SCENARIO_INTERPRETER_SYSTEM_PROMPT } from './prompts';

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_MODEL = 'claude-3-5-sonnet-20241022';

/** Deterministic fallback — restates snapshot values, never invents values. */
function deterministicInterpret(input: InterpretScenarioInput): string {
  const prev = input.previous as {
    projection?: { totalProjectedValue?: number; shortfall?: number };
    feasibility?: { isFeasible?: boolean; shortfall?: number };
  };
  const updated = input.updated as {
    projection?: { totalProjectedValue?: number; shortfall?: number };
    feasibility?: { isFeasible?: boolean; shortfall?: number };
  };

  const lines: string[] = [];
  lines.push(
    `Scenario: ${input.scenarioType.replace(/_/g, ' ').toLowerCase()}.`,
  );

  const prevPV = prev.projection?.totalProjectedValue ?? 0;
  const updPV = updated.projection?.totalProjectedValue ?? 0;
  const pvChange = updPV - prevPV;
  lines.push(
    `Projected value: ₹${Math.round(prevPV).toLocaleString('en-IN')} → ₹${Math.round(updPV).toLocaleString('en-IN')} (${pvChange >= 0 ? '+' : ''}₹${Math.round(pvChange).toLocaleString('en-IN')}).`,
  );

  const prevFeasible = prev.feasibility?.isFeasible ?? false;
  const updFeasible = updated.feasibility?.isFeasible ?? false;
  if (prevFeasible && !updFeasible) {
    lines.push(
      'The goal was previously feasible; after the scenario it has a shortfall.',
    );
  } else if (!prevFeasible && updFeasible) {
    lines.push(
      'The goal was previously not feasible; after the scenario it becomes feasible.',
    );
  }

  lines.push(
    'Returns are assumptions, not guarantees. This is an educational simulation, not investment advice.',
  );
  return lines.join(' ');
}

async function llmInterpret(
  input: InterpretScenarioInput,
): Promise<InterpretScenarioOutput | null> {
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
        max_tokens: 600,
        system: SCENARIO_INTERPRETER_SYSTEM_PROMPT,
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
    return InterpretScenarioOutputSchema.parse(parsed);
  } catch {
    return null;
  }
}

export async function interpretScenario(
  input: InterpretScenarioInput,
): Promise<InterpretScenarioOutput> {
  const validatedInput = InterpretScenarioInputSchema.parse(input);

  const llmResult = await llmInterpret(validatedInput);
  if (llmResult) return llmResult;

  // Deterministic fallback — always available, never invents values.
  const explanation = deterministicInterpret(validatedInput);
  return InterpretScenarioOutputSchema.parse({
    explanation,
    whatChanged: [explanation],
  });
}
