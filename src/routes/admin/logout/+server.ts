import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { ADMIN_SESSION_COOKIE } from '#lib/server/auth';

export const POST: RequestHandler = ({ cookies }) => {
  cookies.delete(ADMIN_SESSION_COOKIE, { path: '/' });
  cookies.delete(ADMIN_SESSION_COOKIE, { path: '/admin' });
  redirect(303, '/admin/login');
};
