import { eq } from 'drizzle-orm';
import { getDb, type DbEnv } from '#lib/server/db';
import { adminUsers } from '#lib/server/db/schema';

export const ADMIN_SESSION_COOKIE = 'geary_admin_session';
export const OAUTH_STATE_COOKIE = 'geary_oauth_state';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export type AdminRole = 'admin' | 'editor';

export interface AdminSessionPayload {
  githubLogin: string;
  role: AdminRole;
  avatarUrl?: string;
  exp: number;
}

export interface AuthEnv extends DbEnv {
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  SESSION_SECRET?: string;
  ADMIN_GITHUB_USERNAMES?: string;
}

export async function resolveAuthEnv(runtimeEnv?: AuthEnv): Promise<AuthEnv> {
  let cfEnv: AuthEnv | undefined;
  try {
    const cfWorkersId = 'cloudflare:workers';
    const mod = (await import(/* @vite-ignore */ cfWorkersId)) as { env?: AuthEnv };
    cfEnv = mod?.env;
  } catch {
    // Not running inside Cloudflare Workers
  }

  return {
    TURSO_DATABASE_URL: runtimeEnv?.TURSO_DATABASE_URL || process.env.TURSO_DATABASE_URL || cfEnv?.TURSO_DATABASE_URL,
    TURSO_AUTH_TOKEN: runtimeEnv?.TURSO_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN || cfEnv?.TURSO_AUTH_TOKEN,
    GITHUB_CLIENT_ID: runtimeEnv?.GITHUB_CLIENT_ID || process.env.GITHUB_CLIENT_ID || cfEnv?.GITHUB_CLIENT_ID,
    GITHUB_CLIENT_SECRET: runtimeEnv?.GITHUB_CLIENT_SECRET || process.env.GITHUB_CLIENT_SECRET || cfEnv?.GITHUB_CLIENT_SECRET,
    SESSION_SECRET: runtimeEnv?.SESSION_SECRET || process.env.SESSION_SECRET || cfEnv?.SESSION_SECRET,
    ADMIN_GITHUB_USERNAMES:
      runtimeEnv?.ADMIN_GITHUB_USERNAMES || process.env.ADMIN_GITHUB_USERNAMES || cfEnv?.ADMIN_GITHUB_USERNAMES,
  };
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function signHmac(data: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return toBase64Url(new Uint8Array(sig));
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function createSessionToken(
  user: Omit<AdminSessionPayload, 'exp'>,
  secret: string,
  ttlMs = SESSION_TTL_MS,
): Promise<string> {
  const payload: AdminSessionPayload = {
    ...user,
    exp: Date.now() + ttlMs,
  };
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await signHmac(encoded, secret);
  return `${encoded}.${signature}`;
}

export async function verifySessionToken(
  token: string | undefined,
  secret: string | undefined,
): Promise<AdminSessionPayload | null> {
  if (!token || !secret) return null;
  const dotIndex = token.indexOf('.');
  if (dotIndex <= 0) return null;

  const encoded = token.slice(0, dotIndex);
  const providedSig = token.slice(dotIndex + 1);
  const expectedSig = await signHmac(encoded, secret);
  if (!timingSafeEqual(providedSig, expectedSig)) return null;

  try {
    const json = new TextDecoder().decode(fromBase64Url(encoded));
    const payload = JSON.parse(json) as Partial<AdminSessionPayload>;
    if (
      typeof payload.githubLogin !== 'string' ||
      (payload.role !== 'admin' && payload.role !== 'editor') ||
      typeof payload.exp !== 'number' ||
      payload.exp < Date.now()
    ) {
      return null;
    }
    return payload as AdminSessionPayload;
  } catch {
    return null;
  }
}

export function parseAllowlistedUsernames(raw?: string): Set<string> {
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((name) => name.trim().replace(/^@/, '').toLowerCase())
      .filter(Boolean),
  );
}

export async function resolveAdminRole(
  githubLogin: string,
  runtimeEnv?: AuthEnv,
): Promise<AdminRole | null> {
  const env = await resolveAuthEnv(runtimeEnv);
  const normalized = githubLogin.trim().toLowerCase();
  if (!normalized) return null;

  const bootstrapAdmins = parseAllowlistedUsernames(env.ADMIN_GITHUB_USERNAMES);
  if (bootstrapAdmins.has(normalized)) {
    return 'admin';
  }

  try {
    const db = await getDb(env);
    const [row] = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.githubLogin, normalized))
      .limit(1);
    if (row && (row.role === 'admin' || row.role === 'editor')) {
      return row.role;
    }
  } catch {
    // DB unavailable or unseeded
  }

  return null;
}

export function buildGitHubAuthorizeUrl(clientId: string, redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: 'read:user',
    state,
  });
  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

export async function exchangeGitHubCode(params: {
  clientId: string;
  clientSecret: string;
  code: string;
  redirectUri: string;
}): Promise<{ githubLogin: string; avatarUrl?: string }> {
  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      client_id: params.clientId,
      client_secret: params.clientSecret,
      code: params.code,
      redirect_uri: params.redirectUri,
    }),
  });

  if (!tokenRes.ok) {
    throw new Error(`GitHub token exchange failed (${tokenRes.status})`);
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string; error?: string };
  if (!tokenData.access_token) {
    throw new Error(tokenData.error || 'GitHub did not return an access token');
  }

  const userRes = await fetch('https://api.github.com/user', {
    headers: {
      authorization: `Bearer ${tokenData.access_token}`,
      accept: 'application/vnd.github+json',
      'user-agent': 'Geary-Admin',
    },
  });

  if (!userRes.ok) {
    throw new Error(`GitHub user fetch failed (${userRes.status})`);
  }

  const user = (await userRes.json()) as { login?: string; avatar_url?: string };
  if (!user.login) {
    throw new Error('GitHub user response missing login');
  }

  return {
    githubLogin: user.login.toLowerCase(),
    avatarUrl: user.avatar_url,
  };
}
