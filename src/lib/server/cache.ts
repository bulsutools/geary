/** Shared CDN edge cache policy for public SSR routes and API endpoints. */
export const CACHE_CONTROL_HEADER =
  'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400';

export const CDN_CACHE_CONTROL_HEADER =
  'public, s-maxage=3600, stale-while-revalidate=86400';

export const CACHE_HEADERS = {
  'cache-control': CACHE_CONTROL_HEADER,
  'cdn-cache-control': CDN_CACHE_CONTROL_HEADER,
} as const;

/** Edge + short browser cache policy for public read-only JSON API endpoints (/api/v1/*). */
export const API_CACHE_CONTROL_HEADER =
  'public, max-age=60, s-maxage=3600, stale-while-revalidate=86400';

export const API_CACHE_HEADERS = {
  'cache-control': API_CACHE_CONTROL_HEADER,
  'cdn-cache-control': CDN_CACHE_CONTROL_HEADER,
} as const;

/** Longer edge cache policy for heavy, low-churn generated payloads (indexes, sitemap). */
export const LONG_CACHE_CONTROL_HEADER =
  'public, max-age=300, s-maxage=21600, stale-while-revalidate=604800';

export const LONG_CDN_CACHE_CONTROL_HEADER =
  'public, s-maxage=21600, stale-while-revalidate=604800';

export const LONG_CACHE_HEADERS = {
  'cache-control': LONG_CACHE_CONTROL_HEADER,
  'cdn-cache-control': LONG_CDN_CACHE_CONTROL_HEADER,
} as const;
