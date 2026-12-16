import type { AskIndexItem } from '#lib/ask';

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

export async function invalidatePublicCaches(runtimeEnv?: CachePurgeEnv): Promise<void> {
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

  try {
    await fetch(`https://api.cloudflare.com/client/v4/zones/${encodeURIComponent(zoneId)}/purge_cache`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ purge_everything: true }),
    });
  } catch {
    // Best-effort purge; edge TTL (s-maxage=3600) will still expire naturally.
  }
}
