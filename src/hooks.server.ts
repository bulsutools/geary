import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import {
  ADMIN_SESSION_COOKIE,
  resolveAdminRole,
  resolveAuthEnv,
  verifySessionToken,
} from '#lib/server/auth';

const PUBLIC_ADMIN_PATHS = new Set(['/admin/login', '/admin/auth/callback', '/admin/logout']);

export const handle: Handle = async ({ event, resolve }) => {
  const pathname = event.url.pathname.replace(/\/+$/, '') || '/';

  if (!pathname.startsWith('/admin')) {
    return resolve(event);
  }

  const env = await resolveAuthEnv(event.platform?.env);
  const token = event.cookies.get(ADMIN_SESSION_COOKIE);
  const session = await verifySessionToken(token, env.SESSION_SECRET);

  if (session) {
    const currentRole = await resolveAdminRole(session.githubLogin, env);
    if (currentRole) {
      event.locals.adminUser = {
        githubLogin: session.githubLogin,
        role: currentRole,
        avatarUrl: session.avatarUrl,
      };
    } else {
      event.cookies.delete(ADMIN_SESSION_COOKIE, { path: '/admin' });
    }
  }

  if (!PUBLIC_ADMIN_PATHS.has(pathname) && !event.locals.adminUser) {
    redirect(303, '/admin/login');
  }

  const response = await resolve(event);
  response.headers.set('cache-control', 'no-store');
  return response;
};
