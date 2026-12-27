/**
 * ai/schemas.ts — Zod schemas for structured AI input/output validation.
 *
 * AI outputs are always validated before being returned to the client. The
 * financial engine remains the source of truth; AI only explains or suggests
 * structured fields that the user must confirm (Plan §7, §2.3 rules 1 & 2).
 */
import { z } from 'zod';

/** Shared rupees / percent numeric constraints. */
const Rupees = z.number().nonnegative().finite();

/** ---------- Goal interpretation ---------- */

export const InterpretGoalInputSchema = z.object({
  text: z.string().min(1, 'text is required').max(2000),
});

export const InterpretGoalOutputSchema = z.object({
  title: z.string().max(200).optional(),
  description: z.string().max(1000).optional(),
  currentPrice: Rupees.optional(),
  horizonMonths: z.number().int().min(1).max(36).optional(),
  currentSavings: Rupees.optional(),
  monthlyContributionCapacity: Rupees.optional(),
  annualInflationRate: z.number().min(0).max(100).optional(),
  riskCapacity: z.enum(['LOW', 'MODERATE', 'HIGH']).optional(),
  confidence: z.enum(['low', 'medium', 'high']),
});

export type InterpretGoalInput = z.infer<typeof InterpretGoalInputSchema>;
export type InterpretGoalOutput = z.infer<typeof InterpretGoalOutputSchema>;

/** ---------- Plan explanation ---------- */

export const ExplainPlanInputSchema = z.object({
  input: z.unknown(),
  target: z.unknown(),
  projection: z.unknown(),
  feasibility: z.unknown(),
  proposal: z.unknown(),
});

export const ExplainPlanOutputSchema = z.object({
  explanation: z.string().min(1).max(5000),
  suggestedMonthlyContribution: Rupees.optional(),
  tradeOffs: z.array(z.string().max(200)).optional(),
});

export type ExplainPlanInput = z.infer<typeof ExplainPlanInputSchema>;
export type ExplainPlanOutput = z.infer<typeof ExplainPlanOutputSchema>;

/** ---------- Scenario interpretation ---------- */

export const InterpretScenarioInputSchema = z.object({
  scenarioType: z.enum([
    'MARKET_DIP',
    'MARKET_RALLY',
    'INFLATION_SHOCK',
    'REPO_RATE_REDUCTION',
    'INCOME_INCREASE',
    'JOB_LOSS',
  ]),
  previous: z.unknown(),
  updated: z.unknown(),
});

export const InterpretScenarioOutputSchema = z.object({
  explanation: z.string().min(1).max(5000),
  whatChanged: z.array(z.string().max(200)).optional(),
  recommendedAction: z.string().max(500).optional(),
});

export type InterpretScenarioInput = z.infer<typeof InterpretScenarioInputSchema>;
export type InterpretScenarioOutput = z.infer<typeof InterpretScenarioOutputSchema>;
