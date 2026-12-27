import { withAuth } from '@/lib/api/withAuth';
import { successResponse } from '@/lib/api/response';
import { calculateGoal } from '@/lib/api/services';

export const POST = withAuth(async (req, userId, params) => {
  const result = await calculateGoal(userId, params.id);
  return successResponse(result);
});
