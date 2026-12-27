import { withAuth } from '@/lib/api/withAuth';
import { successResponse } from '@/lib/api/response';
import { ScenarioCreateSchema } from '@/lib/api/validation';
import {
  listScenarios,
  runScenarioForGoal,
} from '@/lib/api/services';

export const GET = withAuth(async (req, userId, params) => {
  const scenarios = await listScenarios(userId, params.id);
  return successResponse(scenarios);
});

export const POST = withAuth(async (req, userId, params) => {
  const body = ScenarioCreateSchema.parse(await req.json());
  const result = await runScenarioForGoal(
    userId,
    params.id,
    body.scenarioType,
  );
  return successResponse(result, 201);
});
