/**
 * ai/goal-interpreter.ts — Natural-language goal → structured fields.
 *
 * Tries a real LLM (Google Gemini via GOOGLE_API_KEY/GEMINI_API_KEY, or
 * Anthropic via ANTHROPIC_API_KEY) when configured; otherwise uses a
 * deterministic keyword fallback. Output is Zod-validated. The user must
 * confirm extracted values before saving (Plan §7). AI never calculates
 * financial projections (Plan §2.3 rule 1).
 */
import {
  InterpretGoalOutputSchema,
  type InterpretGoalOutput,
} from './schemas';
import { GOAL_INTERPRETER_SYSTEM_PROMPT } from './prompts';
import { complete } from './llm-client';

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
  const textContent = await complete(GOAL_INTERPRETER_SYSTEM_PROMPT, text);
  if (!textContent) return null;

  const parsed = JSON.parse(textContent);
  return InterpretGoalOutputSchema.parse(parsed);
}

export async function interpretGoal(
  text: string,
): Promise<InterpretGoalOutput> {
  const llmResult = await llmInterpret(text);
  if (llmResult) return llmResult;

  const fallback = deterministicInterpret(text);
  return InterpretGoalOutputSchema.parse(fallback);
}
