import { redirect } from '@sveltejs/kit';
import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import {
  ADMIN_SESSION_COOKIE,
  resolveAdminRole,
  resolveAuthEnv,
  resolveEditorUser,
  verifySessionToken,
} from '#lib/server/auth';
import { logServerError } from '#lib/server/log';

const PUBLIC_ADMIN_PATHS = new Set(['/admin/login', '/admin/auth/callback', '/admin/logout']);

function isPublicAdminPath(pathname: string): boolean {
  return PUBLIC_ADMIN_PATHS.has(pathname) || pathname.startsWith('/admin/invite/');
}

function applySecurityHeaders(response: Response): Response {
  response.headers.set('x-content-type-options', 'nosniff');
  response.headers.set('x-frame-options', 'DENY');
  response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  response.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
  return response;
}

export const handle: Handle = async ({ event, resolve }) => {
  const pathname = event.url.pathname.replace(/\/+$/, '') || '/';
  const isAdminRoute = pathname.startsWith('/admin');

  const token = event.cookies.get(ADMIN_SESSION_COOKIE);
  if (token) {
    const env = await resolveAuthEnv(event.platform?.env);
    const session = await verifySessionToken(token, env.SESSION_SECRET);
    if (session) {
      const currentRole =
        session.role === 'editor'
          ? await resolveEditorUser(session.githubLogin, env)
          : await resolveAdminRole(session.githubLogin, env);
      if (currentRole) {
        event.locals.adminUser = {
          githubLogin: session.githubLogin,
          role: currentRole,
          avatarUrl: session.avatarUrl,
        };
      } else {
        event.cookies.delete(ADMIN_SESSION_COOKIE, { path: '/' });
        event.cookies.delete(ADMIN_SESSION_COOKIE, { path: '/admin' });
      }
    } else {
      event.cookies.delete(ADMIN_SESSION_COOKIE, { path: '/' });
      event.cookies.delete(ADMIN_SESSION_COOKIE, { path: '/admin' });
    }
  }

  if (isAdminRoute && !isPublicAdminPath(pathname) && !event.locals.adminUser) {
    redirect(303, '/admin/login');
  }

  const response = applySecurityHeaders(await resolve(event));
  if (isAdminRoute || pathname === '/contribute') {
    response.headers.set('cache-control', 'no-store');
  } else if (event.locals.adminUser) {
    response.headers.set('cache-control', 'private, no-store');
  }
  return response;
};

export const handleError: HandleServerError = ({ error, event }) => {
  const requestId =
    event.request.headers.get('cf-ray') ??
    event.request.headers.get('x-request-id') ??
    undefined;
  const errObj = error && typeof error === 'object' ? (error as { status?: number; message?: string }) : {};
  const status = typeof errObj.status === 'number' ? errObj.status : 500;
  logServerError(error, {
    scope: 'sveltekit.handleError',
    route: event.url.pathname,
    requestId,
    status,
  });
  return {
    message:
      status === 503
        ? errObj.message || 'Service temporarily unavailable.'
        : status === 404
          ? errObj.message || 'Not found'
          : 'An unexpected error occurred.',
  };
};
