import { createClient as createWebClient, type Client } from '@libsql/client/web';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import * as schema from './schema';

export type GearyDb = LibSQLDatabase<typeof schema>;

export interface DbEnv {
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
}

const cachedDbs = new Map<string, GearyDb>();

export const REMOTE_DB_TIMEOUT_MS = 5000;

/**
 * Wrap fetch with an explicit timeout while preserving caller-provided abort signals.
 * Never retries requests automatically so mutations and transactions remain safe.
 */
export function createTimeoutFetch(
  timeoutMs = REMOTE_DB_TIMEOUT_MS,
  baseFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> = fetch,
): (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> {
  return (input, init) => {
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const signal = init?.signal ? AbortSignal.any([init.signal, timeoutSignal]) : timeoutSignal;
    return baseFetch(input, { ...init, signal });
  };
}

const timeoutFetch = createTimeoutFetch();

async function createLibsqlClient(url: string, authToken?: string): Promise<Client> {
  if (url.startsWith('file:') || url === ':memory:') {
    const pkg = '@libsql/client';
    const mod = (await import(/* @vite-ignore */ pkg)) as {
      createClient: (config: { url: string; authToken?: string }) => Client;
    };
    const client = mod.createClient({ url });
    if (url.startsWith('file:')) {
      await client.execute('PRAGMA journal_mode = WAL;');
      await client.execute('PRAGMA busy_timeout = 5000;');
    }
    return client;
  }

  return createWebClient({
    url,
    authToken: authToken || undefined,
    fetch: timeoutFetch,
  });
}

async function resolveDbCredentials(runtimeEnv?: DbEnv): Promise<{ url: string; authToken?: string }> {
  let url = runtimeEnv?.TURSO_DATABASE_URL || process.env.TURSO_DATABASE_URL;
  let authToken = runtimeEnv?.TURSO_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN;

  if (!url) {
    try {
      const cfWorkersId = 'cloudflare:workers';
      const mod = (await import(/* @vite-ignore */ cfWorkersId)) as { env?: DbEnv };
      url = mod?.env?.TURSO_DATABASE_URL;
      authToken = authToken || mod?.env?.TURSO_AUTH_TOKEN;
    } catch {
      // Not running inside Cloudflare Workers
    }
  }

  if (!url) {
    throw new Error('Missing TURSO_DATABASE_URL environment variable.');
  }

  return { url: url.replace(/^turso:\/\//, 'libsql://'), authToken };
}

export async function getDb(runtimeEnv?: DbEnv): Promise<GearyDb> {
  const { url, authToken } = await resolveDbCredentials(runtimeEnv);

  // Only cache local SQLite clients (file:/:memory:). On Cloudflare Workers, reusing
  // a remote @libsql/client/web HttpClient across requests retains Hrana _endpointPromise
  // and stream-close microtasks from an earlier request context, triggering Error 1101.
  const isLocal = url.startsWith('file:') || url === ':memory:';
  if (!isLocal) {
    const client = await createLibsqlClient(url, authToken);
    return drizzle(client, { schema });
  }

  const cacheKey = `${url}::${authToken ?? ''}`;
  const existing = cachedDbs.get(cacheKey);
  if (existing) {
    return existing;
  }

  const client = await createLibsqlClient(url, authToken);
  const db = drizzle(client, { schema });
  cachedDbs.set(cacheKey, db);
  return db;
}
