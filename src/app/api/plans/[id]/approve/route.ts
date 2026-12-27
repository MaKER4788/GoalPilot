import { withAuth } from '@/lib/api/withAuth';
import { successResponse } from '@/lib/api/response';
import { approvePlan } from '@/lib/api/services';

export const POST = withAuth(async (req, userId, params) => {
  const plan = await approvePlan(userId, params.id);
  return successResponse(plan);
});
