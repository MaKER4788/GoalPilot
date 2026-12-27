import { withAuth } from '@/lib/api/withAuth';
import { successResponse } from '@/lib/api/response';
import { z } from 'zod';
import { interpretGoal } from '@/lib/ai/service';
import { InterpretGoalInputSchema } from '@/lib/ai/schemas';

const InterpretGoalSchema = z.object({
  text: InterpretGoalInputSchema.shape.text,
});

export const POST = withAuth(async (req, userId) => {
  const body = InterpretGoalSchema.parse(await req.json());
  const result = await interpretGoal({ text: body.text, userId });
  return successResponse(result);
});
