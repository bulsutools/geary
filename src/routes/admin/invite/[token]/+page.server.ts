import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
  ADMIN_SESSION_COOKIE,
  createSessionToken,
  isValidSessionSecret,
  MIN_PASSWORD_LENGTH,
  resolveAuthEnv,
} from '#lib/server/auth';
import { checkRateLimit, resolveClientIp } from '#lib/server/rate-limit';
import { acceptEditorInvite, getValidEditorInvite } from '#lib/server/repositories/admin';

export const load: PageServerLoad = async ({ params, platform, locals }) => {
  if (locals.adminUser) {
    redirect(303, '/admin');
  }
  const invite = await getValidEditorInvite(params.token, platform?.env);
  if (!invite) {
    return { valid: false as const, email: '' };
  }
  return { valid: true as const, email: invite.email };
};

export const actions: Actions = {
  default: async ({ params, request, cookies, url, platform, getClientAddress }) => {
    const clientIp = resolveClientIp(request, getClientAddress);
    const rateLimit = checkRateLimit(`invite-accept:${clientIp}`, 10, 60_000);
    if (!rateLimit.allowed) {
      return fail(429, { error: 'Too many attempts. Please wait a minute and try again.' });
    }

    const env = await resolveAuthEnv(platform?.env);
    if (!isValidSessionSecret(env.SESSION_SECRET)) {
      return fail(500, { error: 'Server session secret is not configured.' });
    }

    const form = await request.formData();
    const password = String(form.get('password') ?? '');
    const confirmPassword = String(form.get('confirmPassword') ?? '');

    if (password.length < MIN_PASSWORD_LENGTH) {
      return fail(400, { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` });
    }
    if (password !== confirmPassword) {
      return fail(400, { error: 'Passwords do not match.' });
    }

    let email: string;
    try {
      const accepted = await acceptEditorInvite(params.token, password, platform?.env);
      email = accepted.email;
    } catch (err) {
      return fail(400, {
        error: err instanceof Error ? err.message : 'Unable to accept invite.',
      });
    }

    const sessionToken = await createSessionToken(
      { githubLogin: email, role: 'editor', authMethod: 'password' },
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
