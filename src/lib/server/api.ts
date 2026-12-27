import { CACHE_HEADERS } from '#lib/server/cache';
import { checkRateLimit, resolveClientIp } from '#lib/server/rate-limit';

export const MAX_API_QUERY_LENGTH = 100;
const PUBLIC_API_RATE_LIMIT = 120;
const PUBLIC_API_WINDOW_MS = 60_000;

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'content-type',
} as const;

const PROBLEM_TITLES: Record<400 | 404 | 429 | 503, string> = {
  400: 'Bad Request',
  404: 'Not Found',
  429: 'Too Many Requests',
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

/** Deterministic lightweight weak ETag safe for Cloudflare Workers, Bun, and Node. */
export function buildWeakEtag(payload: string): string {
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `W/"${payload.length.toString(16)}-${(hash >>> 0).toString(16)}"`;
}

/** Return JSON with weak ETag, or 304 Not Modified when If-None-Match matches. */
export function apiCachedJson(body: unknown, request?: Request): Response {
  const serialized = JSON.stringify(body);
  const etag = buildWeakEtag(serialized);
  if (request?.headers.get('if-none-match') === etag) {
    return new Response(null, {
      status: 304,
      headers: {
        etag,
        ...CORS_HEADERS,
        ...CACHE_HEADERS,
      },
    });
  }
  return new Response(serialized, {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      etag,
      ...CORS_HEADERS,
      ...CACHE_HEADERS,
    },
  });
}

/** Defense-in-depth per-isolate rate limiter for public read-only /api/v1/* endpoints. */
export function checkApiRateLimit(
  request: Request | undefined,
  scope: string,
  getClientAddress?: () => string,
): Response | null {
  if (!request) return null;
  const ip = resolveClientIp(request, getClientAddress);
  const result = checkRateLimit(`api:${scope}:${ip}`, PUBLIC_API_RATE_LIMIT, PUBLIC_API_WINDOW_MS);
  if (result.allowed) return null;
  return apiError(
    'Too many requests. Please slow down and try again shortly.',
    429,
    { 'retry-after': String(result.retryAfterSeconds) },
  );
}

/** Return RFC 9457-aligned problem details while keeping the legacy `error` field for compatibility. */
export function apiError(
  error: string,
  status: 400 | 404 | 429 | 503,
  extraHeaders?: Record<string, string>,
): Response {
  return apiJson(
    {
      type: `about:blank`,
      title: PROBLEM_TITLES[status],
      status,
      detail: error,
      error,
    },
    status,
    status === 503 ? { 'retry-after': '30', ...extraHeaders } : extraHeaders,
  );
}

export function apiOptions(): Response {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}
