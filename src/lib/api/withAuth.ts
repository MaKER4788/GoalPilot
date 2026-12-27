import { getCurrentUser } from '@/lib/session';
import { isAppError } from './errors';
import { errorResponse, successResponse } from './response';

export type AuthedHandler = (
  req: Request,
  userId: string,
  params: Record<string, string>,
) => Promise<Response> | Response;

/**
 * Wraps an API route handler so it:
 *   - requires an authenticated session (derived from the httpOnly cookie,
 *     never from a user-supplied userId),
 *   - converts AppError / Zod validation errors into structured responses,
 *   - resolves Next 15's params promise before invoking the handler.
 */
export function withAuth(handler: AuthedHandler) {
  return async (
    req: Request,
    context: { params?: unknown },
  ): Promise<Response> => {
    let userId: string;
    try {
      const user = await getCurrentUser();
      if (!user) return errorResponse('Unauthenticated', 401);
      userId = user.id;
    } catch {
      return errorResponse('Unauthenticated', 401);
    }

    let params: Record<string, string> = {};
    if (context?.params) {
      try {
        params = (await context.params) as Record<string, string>;
      } catch {
        params = {};
      }
    }

    try {
      const result = await handler(req, userId, params);
      return result instanceof Response ? result : successResponse(result);
    } catch (e) {
      if (isAppError(e)) return errorResponse(e.message, e.status);
      const err = e as { name?: string; issues?: unknown; errors?: unknown };
      if (err.name === 'ZodError')
        return errorResponse('Validation failed', 400, err.issues ?? err.errors);
      return errorResponse('Internal server error', 500);
    }
  };
}
