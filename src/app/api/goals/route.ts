import { withAuth } from '@/lib/api/withAuth';
import { successResponse } from '@/lib/api/response';
import { GoalCreateSchema } from '@/lib/api/validation';
import { createGoal, listGoals } from '@/lib/api/services';

export const POST = withAuth(async (req, userId) => {
  const body = GoalCreateSchema.parse(await req.json());
  const goal = await createGoal(userId, body);
  return successResponse(goal, 201);
});

export const GET = withAuth(async (req, userId) => {
  const goals = await listGoals(userId);
  return successResponse(goals);
});
