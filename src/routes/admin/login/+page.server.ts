import { redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
  buildGitHubAuthorizeUrl,
  OAUTH_STATE_COOKIE,
  resolveAuthEnv,
} from '#lib/server/auth';

export const load: PageServerLoad = async ({ locals, url, platform }) => {
  if (locals.adminUser) {
    redirect(303, '/admin');
  }
  const env = await resolveAuthEnv(platform?.env);
  return {
    oauthConfigured: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET && env.SESSION_SECRET),
    errorMessage: url.searchParams.get('error'),
  };
};

export const actions: Actions = {
  default: async ({ cookies, url, platform }) => {
    const env = await resolveAuthEnv(platform?.env);
    if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !env.SESSION_SECRET) {
      redirect(303, '/admin/login?error=missing_oauth_config');
    }

    const state = crypto.randomUUID();
    cookies.set(OAUTH_STATE_COOKIE, state, {
      path: '/admin',
      httpOnly: true,
      sameSite: 'lax',
      secure: url.protocol === 'https:',
      maxAge: 600,
    });

    const redirectUri = new URL('/admin/auth/callback', url.origin).href;
    redirect(303, buildGitHubAuthorizeUrl(env.GITHUB_CLIENT_ID, redirectUri, state), {
      external: true,
    });
  },
};
