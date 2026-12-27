/**
 * ai/goal-interpreter.ts — Natural-language goal → structured fields.
 *
 * Tries a real LLM (Anthropic Messages API) when ANTHROPIC_API_KEY is
 * configured; otherwise uses a deterministic keyword fallback. Output is
 * Zod-validated. The user must confirm extracted values before saving
 * (Plan §7). AI never calculates financial projections (Plan §2.3 rule 1).
 */
import {
  InterpretGoalOutputSchema,
  type InterpretGoalOutput,
} from './schemas';
import { GOAL_INTERPRETER_SYSTEM_PROMPT } from './prompts';

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_MODEL = 'claude-3-5-sonnet-20241022';

/** Deterministic fallback: keyword-based extraction, never invents values. */
function deterministicInterpret(text: string): InterpretGoalOutput {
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
  const priceMatch = t.match(/(?:worth|of|for|₹|rs?\.?)\s*([\d,]+(?:\.\d+)?)\s*(lakh|crore)?/);
  if (priceMatch) {
    let value = parseFloat(priceMatch[1].replace(/,/g, ''));
    const unit = priceMatch[2];
    if (unit === 'lakh') value *= 100000;
    else if (unit === 'crore') value *= 10000000;
    currentPrice = value;
  }

  let riskCapacity: 'LOW' | 'MODERATE' | 'HIGH' | undefined;
  if (t.includes('high risk') || t.includes('aggressive'))
    riskCapacity = 'HIGH';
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

async function llmInterpret(text: string): Promise<InterpretGoalOutput | null> {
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
        max_tokens: 500,
        system: GOAL_INTERPRETER_SYSTEM_PROMPT,
        messages: [{ role: 'user', content: text }],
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
    return InterpretGoalOutputSchema.parse(parsed);
  } catch {
    return null;
  }
}

export async function interpretGoal(
  text: string,
): Promise<InterpretGoalOutput> {
  const llmResult = await llmInterpret(text);
  if (llmResult) return llmResult;

  const fallback = deterministicInterpret(text);
  return InterpretGoalOutputSchema.parse(fallback);
}
