import { withAuth } from '@/lib/api/withAuth';
import { successResponse } from '@/lib/api/response';
import { GoalUpdateSchema } from '@/lib/api/validation';
import { getGoal, updateGoal, deleteGoal } from '@/lib/api/services';

export const GET = withAuth(async (req, userId, params) => {
  const goal = await getGoal(userId, params.id);
  return successResponse(goal);
});

export const PATCH = withAuth(async (req, userId, params) => {
  const body = GoalUpdateSchema.parse(await req.json());
  const goal = await updateGoal(userId, params.id, body);
  return successResponse(goal);
});

export const DELETE = withAuth(async (req, userId, params) => {
  await deleteGoal(userId, params.id);
  return successResponse({ ok: true });
});
