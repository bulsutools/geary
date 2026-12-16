import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
  ADMIN_SESSION_COOKIE,
  createSessionToken,
  exchangeGitHubCode,
  OAUTH_STATE_COOKIE,
  resolveAdminRole,
  resolveAuthEnv,
} from '#lib/server/auth';

export const GET: RequestHandler = async ({ url, cookies, platform }) => {
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const expectedState = cookies.get(OAUTH_STATE_COOKIE);
  cookies.delete(OAUTH_STATE_COOKIE, { path: '/admin' });

  if (!code || !state || !expectedState || state !== expectedState) {
    redirect(303, '/admin/login?error=invalid_state');
  }

  const env = await resolveAuthEnv(platform?.env);
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !env.SESSION_SECRET) {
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
