import { API_CACHE_HEADERS } from '#lib/server/cache';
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

function getWorkersEdgeCache(): Cache | null {
  try {
    const cacheStorage = (globalThis as unknown as { caches?: { default?: Cache } }).caches;
    return cacheStorage?.default ?? null;
  } catch {
    return null;
  }
}

function edgeCacheKey(request: Request): Request {
  // Normalize cache key by URL only so varying request headers don't fragment entries.
  return new Request(request.url, { method: 'GET' });
}

/** Check Cloudflare Workers Cache API before hitting Turso/libSQL. No-op outside Workers. */
export async function matchEdgeCache(request?: Request): Promise<Response | null> {
  if (!request || request.method !== 'GET') return null;
  const cache = getWorkersEdgeCache();
  if (!cache) return null;
  try {
    const hit = await cache.match(edgeCacheKey(request));
    if (!hit) return null;
    const etag = hit.headers.get('etag');
    if (etag && request.headers.get('if-none-match') === etag) {
      return new Response(null, {
        status: 304,
        headers: { etag, ...CORS_HEADERS, ...API_CACHE_HEADERS, 'x-geary-cache': 'HIT' },
      });
    }
    const headers = new Headers(hit.headers);
    headers.set('x-geary-cache', 'HIT');
    return new Response(hit.body, { status: hit.status, headers });
  } catch {
    return null;
  }
}

function storeEdgeCache(request: Request | undefined, response: Response): void {
  if (!request || request.method !== 'GET' || response.status !== 200) return;
  const cache = getWorkersEdgeCache();
  if (!cache) return;
  try {
    void cache.put(edgeCacheKey(request), response.clone()).catch(() => {});
  } catch {
    // Cache writes are best-effort.
  }
}

export function apiJson(body: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
      ...(status === 200 ? API_CACHE_HEADERS : { 'cache-control': 'no-store' }),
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

/** Return JSON with weak ETag, store in Workers Cache API, or return 304 when If-None-Match matches. */
export function apiCachedJson(body: unknown, request?: Request): Response {
  const serialized = JSON.stringify(body);
  const etag = buildWeakEtag(serialized);
  if (request?.headers.get('if-none-match') === etag) {
    return new Response(null, {
      status: 304,
      headers: {
        etag,
        ...CORS_HEADERS,
        ...API_CACHE_HEADERS,
      },
    });
  }
  const response = new Response(serialized, {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      etag,
      ...CORS_HEADERS,
      ...API_CACHE_HEADERS,
    },
  });
  storeEdgeCache(request, response);
  return response;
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
