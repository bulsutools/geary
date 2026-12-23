import { CACHE_HEADERS } from '#lib/server/cache';

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'content-type',
} as const;

const PROBLEM_TITLES: Record<400 | 404 | 503, string> = {
  400: 'Bad Request',
  404: 'Not Found',
  503: 'Service Unavailable',
};

export function apiJson(body: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
      ...(status === 200 ? CACHE_HEADERS : { 'cache-control': 'no-store' }),
      ...extraHeaders,
    },
  });
}

/** Return RFC 9457-aligned problem details while keeping the legacy `error` field for compatibility. */
export function apiError(error: string, status: 400 | 404 | 503): Response {
  return apiJson(
    {
      type: `about:blank`,
      title: PROBLEM_TITLES[status],
      status,
      detail: error,
      error,
    },
    status,
    status === 503 ? { 'retry-after': '30' } : undefined,
  );
}

export function apiOptions(): Response {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}
