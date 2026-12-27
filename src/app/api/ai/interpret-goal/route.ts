import { withAuth } from '@/lib/api/withAuth';
import { successResponse } from '@/lib/api/response';
import { z } from 'zod';
import { interpretGoal } from '@/lib/ai/service';

const InterpretGoalSchema = z.object({
  text: z.string().min(1, 'text is required'),
});

export const POST = withAuth(async (req) => {
  const body = InterpretGoalSchema.parse(await req.json());
  const result = await interpretGoal(body.text);
  return successResponse(result);
});
