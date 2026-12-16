import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
  ADMIN_SESSION_COOKIE,
  createSessionToken,
  exchangeGitHubCode,
  isValidSessionSecret,
  OAUTH_STATE_COOKIE,
  resolveAdminRole,
  resolveAuthEnv,
} from '#lib/server/auth';
import { checkRateLimit, resolveClientIp } from '#lib/server/rate-limit';

export const GET: RequestHandler = async ({ url, cookies, platform, request, getClientAddress }) => {
  const clientIp = resolveClientIp(request, getClientAddress);
  const rateLimit = checkRateLimit(`oauth-callback:${clientIp}`, 15, 60_000);
  if (!rateLimit.allowed) {
    return new Response('Too many authentication attempts. Please wait and try again.', {
      status: 429,
      headers: {
        'retry-after': String(rateLimit.retryAfterSeconds),
        'cache-control': 'no-store',
      },
    });
  }
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const expectedState = cookies.get(OAUTH_STATE_COOKIE);
  cookies.delete(OAUTH_STATE_COOKIE, { path: '/admin' });

  if (!code || !state || !expectedState || state !== expectedState) {
    redirect(303, '/admin/login?error=invalid_state');
  }

  const env = await resolveAuthEnv(platform?.env);
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !isValidSessionSecret(env.SESSION_SECRET)) {
    redirect(303, '/admin/login?error=missing_oauth_config');
  }

  let ghUser: { githubLogin: string; avatarUrl?: string };
  try {
    const redirectUri = new URL('/admin/auth/callback', url.origin).href;
    ghUser = await exchangeGitHubCode({
      clientId: env.GITHUB_CLIENT_ID,
      clientSecret: env.GITHUB_CLIENT_SECRET,
      code,
      redirectUri,
    });
  } catch {
    redirect(303, '/admin/login?error=oauth_failed');
  }

  const role = await resolveAdminRole(ghUser.githubLogin, env);
  if (!role) {
    redirect(303, '/admin/login?error=unauthorized');
  }

  const sessionToken = await createSessionToken(
    {
      githubLogin: ghUser.githubLogin,
      role,
      avatarUrl: ghUser.avatarUrl,
    },
    env.SESSION_SECRET,
  );

  cookies.set(ADMIN_SESSION_COOKIE, sessionToken, {
    path: '/admin',
    httpOnly: true,
    sameSite: 'lax',
    secure: url.protocol === 'https:',
    maxAge: 60 * 60 * 24 * 7,
  });

  redirect(303, '/admin');
};
