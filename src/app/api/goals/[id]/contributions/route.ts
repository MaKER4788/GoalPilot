import { withAuth } from '@/lib/api/withAuth';
import { successResponse } from '@/lib/api/response';
import { ContributionCreateSchema } from '@/lib/api/validation';
import {
  createContribution,
  listContributions,
} from '@/lib/api/services';

export const GET = withAuth(async (req, userId, params) => {
  const contributions = await listContributions(userId, params.id);
  return successResponse(contributions);
});

export const POST = withAuth(async (req, userId, params) => {
  const body = ContributionCreateSchema.parse(await req.json());
  const contribution = await createContribution(userId, params.id, body);
  return successResponse(contribution, 201);
});
