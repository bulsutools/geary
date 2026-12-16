import { eq } from 'drizzle-orm';
import { getDb, type DbEnv } from '#lib/server/db';
import { adminUsers, editorUsers } from '#lib/server/db/schema';

export const ADMIN_SESSION_COOKIE = 'geary_admin_session';
export const OAUTH_STATE_COOKIE = 'geary_oauth_state';
export const MIN_SESSION_SECRET_LENGTH = 32;
export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;
const PBKDF2_ITERATIONS = 100_000;
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

/** Enforce minimum entropy length on HMAC session signing secrets. */
export function isValidSessionSecret(secret: string | undefined): secret is string {
  return typeof secret === 'string' && secret.trim().length >= MIN_SESSION_SECRET_LENGTH;
}

export type AdminRole = 'admin' | 'editor';
export type AuthMethod = 'github' | 'password';

export interface AdminSessionPayload {
  githubLogin: string;
  role: AdminRole;
  authMethod?: AuthMethod;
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

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** Return a validation error if password fails length or character-class rules, else null. */
export function getPasswordStrengthError(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    return `Password must be ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} characters.`;
  }
  if (!/[A-Z]/.test(password)) return 'Password must include an uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must include a lowercase letter.';
  if (!/\d/.test(password)) return 'Password must include a number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include a special character.';
  return null;
}

/** Validate editor password strength per Geary policy. */
export function isValidEditorPassword(password: string): boolean {
  return getPasswordStrengthError(password) === null;
}

/** Hash an editor password with PBKDF2-SHA256 (Web Crypto, Workers-compatible). */
export async function hashPassword(password: string): Promise<string> {
  const strengthError = getPasswordStrengthError(password);
  if (strengthError) {
    throw new Error(strengthError);
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${toBase64Url(salt)}$${toBase64Url(new Uint8Array(derived))}`;
}

/** Verify a password against a stored PBKDF2-SHA256 hash in constant time. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (!password || password.length > MAX_PASSWORD_LENGTH) return false;
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 10_000) return false;

  try {
    const salt = fromBase64Url(parts[2]);
    const expectedHash = parts[3];
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const derived = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: salt.buffer as ArrayBuffer,
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      256,
    );
    return timingSafeEqual(toBase64Url(new Uint8Array(derived)), expectedHash);
  } catch {
    return false;
  }
}

/** SHA-256 hash a raw invite token so plaintext tokens are never stored in the DB. */
export async function hashInviteToken(rawToken: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawToken));
  return toBase64Url(new Uint8Array(digest));
}

export async function createSessionToken(
  user: Omit<AdminSessionPayload, 'exp'>,
  secret: string,
  ttlMs = SESSION_TTL_MS,
): Promise<string> {
  if (!isValidSessionSecret(secret)) {
    throw new Error(`SESSION_SECRET must be at least ${MIN_SESSION_SECRET_LENGTH} characters`);
  }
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
  if (!token || !isValidSessionSecret(secret)) return null;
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
): Promise<'admin' | null> {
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
    if (row && row.role === 'admin') {
      return 'admin';
    }
  } catch {
    // DB unavailable or unseeded
  }

  return null;
}

export async function resolveEditorUser(
  email: string,
  runtimeEnv?: AuthEnv,
): Promise<'editor' | null> {
  const env = await resolveAuthEnv(runtimeEnv);
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  try {
    const db = await getDb(env);
    const [row] = await db
      .select({ id: editorUsers.id })
      .from(editorUsers)
      .where(eq(editorUsers.email, normalized))
      .limit(1);
    if (row) return 'editor';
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
