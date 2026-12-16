import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
  ADMIN_SESSION_COOKIE,
  buildGitHubAuthorizeUrl,
  createSessionToken,
  isValidSessionSecret,
  OAUTH_STATE_COOKIE,
  resolveAuthEnv,
} from '#lib/server/auth';
import { checkRateLimit, resolveClientIp } from '#lib/server/rate-limit';
import { authenticateEditor } from '#lib/server/repositories/admin';

export const load: PageServerLoad = async ({ locals, url, platform }) => {
  if (locals.adminUser) {
    redirect(303, '/admin');
  }
  const env = await resolveAuthEnv(platform?.env);
  return {
    oauthConfigured: Boolean(
      env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET && isValidSessionSecret(env.SESSION_SECRET),
    ),
    passwordConfigured: isValidSessionSecret(env.SESSION_SECRET),
    errorMessage: url.searchParams.get('error'),
  };
};

export const actions: Actions = {
  github: async ({ cookies, url, platform }) => {
    const env = await resolveAuthEnv(platform?.env);
    if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !isValidSessionSecret(env.SESSION_SECRET)) {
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
  password: async ({ request, cookies, url, platform, getClientAddress }) => {
    const clientIp = resolveClientIp(request, getClientAddress);
    const rateLimit = checkRateLimit(`password-login:${clientIp}`, 10, 60_000);
    if (!rateLimit.allowed) {
      return fail(429, { error: 'Too many sign-in attempts. Please wait a minute and try again.' });
    }

    const env = await resolveAuthEnv(platform?.env);
    if (!isValidSessionSecret(env.SESSION_SECRET)) {
      return fail(500, { error: 'Session secret is not configured.' });
    }

    const form = await request.formData();
    const email = String(form.get('email') ?? '');
    const normalizedEmail = email.trim().toLowerCase();
    const password = String(form.get('password') ?? '');

    if (normalizedEmail) {
      const emailRateLimit = checkRateLimit(`password-login-email:${normalizedEmail}`, 10, 15 * 60_000);
      if (!emailRateLimit.allowed) {
        return fail(429, { error: 'Too many sign-in attempts. Please wait a few minutes and try again.' });
      }
    }

    const editor = await authenticateEditor(email, password, platform?.env);
    if (!editor) {
      return fail(401, { error: 'Invalid email or password.' });
    }

    const sessionToken = await createSessionToken(
      { githubLogin: editor.email, role: 'editor', authMethod: 'password' },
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
  },
};
