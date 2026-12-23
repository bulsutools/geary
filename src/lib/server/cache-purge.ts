import type { AskIndexItem } from '#lib/ask';
import { logServerError } from '#lib/server/log';

let cachedAskIndex: AskIndexItem[] | null = null;

export function getCachedAskIndex(): AskIndexItem[] | null {
  return cachedAskIndex;
}

export function setCachedAskIndex(items: AskIndexItem[]): void {
  cachedAskIndex = items;
}

export function clearCachedAskIndex(): void {
  cachedAskIndex = null;
}

export interface CachePurgeEnv {
  CLOUDFLARE_ZONE_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
}

export interface CachePurgeOptions {
  /** Optional list of absolute URLs or site paths to purge instead of purging everything. */
  urls?: string[];
  siteOrigin?: string;
}

const DEFAULT_SITE_ORIGIN = 'https://geary.bulsu.tools';
const PURGE_TIMEOUT_MS = 4000;

export async function invalidatePublicCaches(
  runtimeEnv?: CachePurgeEnv,
  options?: CachePurgeOptions,
): Promise<void> {
  clearCachedAskIndex();

  let zoneId = runtimeEnv?.CLOUDFLARE_ZONE_ID || process.env.CLOUDFLARE_ZONE_ID;
  let apiToken = runtimeEnv?.CLOUDFLARE_API_TOKEN || process.env.CLOUDFLARE_API_TOKEN;

  if (!zoneId || !apiToken) {
    try {
      const cfWorkersId = 'cloudflare:workers';
      const mod = (await import(/* @vite-ignore */ cfWorkersId)) as { env?: CachePurgeEnv };
      zoneId = zoneId || mod?.env?.CLOUDFLARE_ZONE_ID;
      apiToken = apiToken || mod?.env?.CLOUDFLARE_API_TOKEN;
    } catch {
      // Not running in Cloudflare Workers
    }
  }

  if (!zoneId || !apiToken) return;

  const origin = options?.siteOrigin ?? DEFAULT_SITE_ORIGIN;
  const files = options?.urls?.length
    ? Array.from(
        new Set(
          options.urls.map((entry) =>
            entry.startsWith('http://') || entry.startsWith('https://')
              ? entry
              : new URL(entry, origin).href,
          ),
        ),
      )
    : undefined;

  const payload = files && files.length <= 30 ? { files } : { purge_everything: true };

  try {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(zoneId)}/purge_cache`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(PURGE_TIMEOUT_MS),
      },
    );
    if (!response.ok) {
      logServerError(new Error(`Cloudflare purge returned HTTP ${response.status}`), {
        scope: 'cache-purge',
        status: response.status,
        detail: { mode: 'files' in payload ? 'targeted' : 'everything', count: files?.length },
      });
    }
  } catch (err) {
    logServerError(err, {
      scope: 'cache-purge',
      detail: { mode: 'files' in payload ? 'targeted' : 'everything', count: files?.length },
    });
  }
}
