import { withAuth } from '@/lib/api/withAuth';
import { successResponse } from '@/lib/api/response';
import { explainPlan } from '@/lib/ai/service';
import { ExplainPlanInputSchema } from '@/lib/ai/schemas';

const ExplainPlanSchema = ExplainPlanInputSchema;

export const POST = withAuth(async (req, userId) => {
  const body = ExplainPlanSchema.parse(await req.json());
  const explanation = await explainPlan({ ...body, userId });
  return successResponse({ explanation });
});
