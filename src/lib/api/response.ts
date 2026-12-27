export function successResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({ data }), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

export function errorResponse(
  message: string,
  status = 500,
  details?: unknown,
): Response {
  return new Response(
    JSON.stringify({ error: { message, details } }),
    {
      status,
      headers: { 'content-type': 'application/json' },
    },
  );
}
