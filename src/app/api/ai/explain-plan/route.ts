import { withAuth } from '@/lib/api/withAuth';
import { successResponse } from '@/lib/api/response';
import { z } from 'zod';
import { explainPlan } from '@/lib/ai/service';
import type {
  GoalInput,
  TargetResult,
  ProjectionResult,
  FeasibilityResult,
  AllocationProposal,
} from '@/lib/allocation-engine';

type ExplainPlanInput = {
  input: GoalInput;
  target: TargetResult;
  projection: ProjectionResult;
  feasibility: FeasibilityResult;
  proposal: AllocationProposal;
};

const ExplainPlanSchema = z.object({
  input: z.unknown(),
  target: z.unknown(),
  projection: z.unknown(),
  feasibility: z.unknown(),
  proposal: z.unknown(),
});

export const POST = withAuth(async (req) => {
  const body = ExplainPlanSchema.parse(await req.json());
  const explanation = await explainPlan(
    body as unknown as ExplainPlanInput,
  );
  return successResponse({ explanation });
});
