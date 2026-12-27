import { withAuth } from '@/lib/api/withAuth';
import { successResponse } from '@/lib/api/response';
import { allocateGoal } from '@/lib/api/services';

export const POST = withAuth(async (req, userId, params) => {
  const result = await allocateGoal(userId, params.id);
  return successResponse(result, 201);
});
