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

export interface CachePurgeEnv {}

export interface CachePurgeOptions {
  /** Retained for call-site compatibility; edge freshness is controlled via Cache-Control. */
  urls?: string[];
  siteOrigin?: string;
}

/**
 * Invalidate in-memory caches immediately. Public HTTP responses rely on short
 * `s-maxage=60, stale-while-revalidate=300` CDN headers instead of a provider purge API.
 */
export async function invalidatePublicCaches(
  _runtimeEnv?: CachePurgeEnv,
  _options?: CachePurgeOptions,
): Promise<void> {
  clearCachedAskIndex();
}
