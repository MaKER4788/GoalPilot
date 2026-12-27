import { z } from 'zod';

export const RiskCapacitySchema = z.enum(['LOW', 'MODERATE', 'HIGH']);

export const ScenarioTypeSchema = z.enum([
  'MARKET_DIP',
  'MARKET_RALLY',
  'INFLATION_SHOCK',
  'REPO_RATE_REDUCTION',
  'INCOME_INCREASE',
  'JOB_LOSS',
]);

export const GoalCreateSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  currentPrice: z.number().positive('currentPrice must be positive'),
  deadline: z.string().min(1, 'deadline is required'),
  horizonMonths: z
    .number()
    .int()
    .positive('horizonMonths must be positive')
    .max(36, 'horizonMonths must not exceed 36'),
  annualInflationRate: z
    .number()
    .min(0, 'annualInflationRate must be non-negative')
    .max(100, 'annualInflationRate must not exceed 100'),
  currentSavings: z
    .number()
    .nonnegative('currentSavings must be non-negative'),
  monthlyContributionCapacity: z
    .number()
    .nonnegative('monthlyContributionCapacity must be non-negative'),
  riskCapacity: RiskCapacitySchema,
});

export type GoalCreateInput = z.infer<typeof GoalCreateSchema>;

export const GoalUpdateSchema = GoalCreateSchema.partial();

export type GoalUpdateInput = z.infer<typeof GoalUpdateSchema>;

export const ScenarioCreateSchema = z.object({
  scenarioType: ScenarioTypeSchema,
});

export type ScenarioCreateInput = z.infer<typeof ScenarioCreateSchema>;

export const ContributionCreateSchema = z.object({
  amount: z.number().positive('amount must be positive'),
  contributionDate: z.string().min(1, 'contributionDate is required'),
  note: z.string().max(500).optional(),
});

export type ContributionCreateInput = z.infer<typeof ContributionCreateSchema>;
