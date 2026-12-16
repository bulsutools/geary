import { expect, test } from '@playwright/test';

const SESSION_COOKIE = 'geary_admin_session';
const OAUTH_STATE_COOKIE = 'geary_oauth_state';
const SESSION_SECRET = process.env.SESSION_SECRET ?? 'pw-security-test-secret-0123456789';
const ADMIN_LOGIN = (process.env.ADMIN_GITHUB_USERNAMES ?? 'ci-admin')
  .split(',')[0]
  .trim()
  .replace(/^@/, '')
  .toLowerCase();

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function signSessionCookie(
  payload: { githubLogin: string; role: 'admin' | 'editor'; exp: number },
  secret = SESSION_SECRET,
): Promise<string> {
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encoded));
  return `${encoded}.${toBase64Url(new Uint8Array(sig))}`;
}

test.describe('Security: Auth, RBAC, OAuth CSRF, and Headers', () => {
  test('redirects all unauthenticated GET and POST requests on /admin/* to /admin/login', async ({
    request,
    baseURL,
  }) => {
    const protectedGetPaths = [
      '/admin',
      '/admin/articles',
      '/admin/articles/new',
      '/admin/calendar',
      '/admin/map',
      '/admin/users',
    ];

    for (const path of protectedGetPaths) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status(), `GET ${path}`).toBe(303);
      expect(res.headers()['location']).toContain('/admin/login');
    }

    const protectedPosts: Array<{ path: string; form: Record<string, string> }> = [
      {
        path: '/admin/articles/new',
        form: { title: 'Unauthorized', category: 'academics', body: 'Blocked' },
      },
      {
        path: '/admin/calendar?/saveEvent',
        form: { month: '2026-08', dateText: '1', title: 'Blocked', category: 'undergraduate' },
      },
      {
        path: '/admin/users?/save',
        form: { githubLogin: 'attacker', role: 'admin' },
      },
    ];

    for (const item of protectedPosts) {
      const res = await fetch(`${baseURL}${item.path}`, {
        method: 'POST',
        redirect: 'manual',
        headers: {
          Accept: 'text/html',
          Origin: baseURL!,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams(item.form),
      });
      expect(res.status, `POST ${item.path}`).toBe(303);
      expect(res.headers.get('location'), `POST ${item.path}`).toContain('/admin/login');
    }

    // Confirm unauthenticated POST did not create an article in the database
    const checkArticle = await request.get('/articles/unauthorized');
    expect(checkArticle.status()).toBe(404);
  });

  test('rejects tampered, wrong-secret, expired, and revoked session cookies', async ({
    request,
  }) => {
    const validAdmin = await signSessionCookie({
      githubLogin: ADMIN_LOGIN,
      role: 'admin',
      exp: Date.now() + 60_000,
    });
    const wrongSecret = await signSessionCookie(
      { githubLogin: ADMIN_LOGIN, role: 'admin', exp: Date.now() + 60_000 },
      'wrong-secret',
    );
    const expired = await signSessionCookie({
      githubLogin: ADMIN_LOGIN,
      role: 'admin',
      exp: Date.now() - 1_000,
    });
    const revokedUser = await signSessionCookie({
      githubLogin: 'revoked-ghost-user',
      role: 'admin',
      exp: Date.now() + 60_000,
    });

    for (const badCookie of [`${validAdmin}tamper`, wrongSecret, expired, 'malformed', revokedUser]) {
      const res = await request.get('/admin', {
        maxRedirects: 0,
        headers: { Cookie: `${SESSION_COOKIE}=${badCookie}` },
      });
      expect(res.status()).toBe(303);
      expect(res.headers()['location']).toContain('/admin/login');
    }
  });

  test('enforces OAuth CSRF state validation and sets HttpOnly SameSite=Lax cookie on login', async ({
    request,
    baseURL,
  }) => {
    // Missing state/code/cookie must fail closed
    const missingCookie = await request.get('/admin/auth/callback?code=abc&state=xyz', {
      maxRedirects: 0,
    });
    expect(missingCookie.status()).toBe(303);
    expect(missingCookie.headers()['location']).toContain('/admin/login?error=invalid_state');

    const mismatchedState = await request.get('/admin/auth/callback?code=abc&state=wrong', {
      maxRedirects: 0,
      headers: { Cookie: `${OAUTH_STATE_COOKIE}=expected-state` },
    });
    expect(mismatchedState.status()).toBe(303);
    expect(mismatchedState.headers()['location']).toContain('/admin/login?error=invalid_state');

    // POST /admin/login sets HttpOnly SameSite=Lax state cookie and redirects to GitHub
    const loginRes = await fetch(`${baseURL}/admin/login`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        Accept: 'text/html',
        Origin: baseURL!,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: '',
    });
    expect(loginRes.status).toBe(303);
    expect(loginRes.headers.get('location')).toContain('https://github.com/login/oauth/authorize');
    const setCookie = loginRes.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain(`${OAUTH_STATE_COOKIE}=`);
    expect(setCookie.toLowerCase()).toContain('httponly');
    expect(setCookie.toLowerCase()).toContain('samesite=lax');
  });

  test('blocks cross-origin POST requests via SvelteKit CSRF origin check', async ({ request }) => {
    const adminCookie = await signSessionCookie({
      githubLogin: ADMIN_LOGIN,
      role: 'admin',
      exp: Date.now() + 60_000,
    });

    const crossOriginPost = await request.post('/admin/users?/save', {
      maxRedirects: 0,
      headers: {
        Cookie: `${SESSION_COOKIE}=${adminCookie}`,
        Origin: 'https://evil.example',
      },
      form: { githubLogin: 'attacker', role: 'admin' },
    });
    expect(crossOriginPost.status()).toBe(403);
  });

  test('enforces RBAC (editor blocked from /admin/users) and no-store cache headers', async ({
    request,
    baseURL,
  }) => {
    const adminCookie = await signSessionCookie({
      githubLogin: ADMIN_LOGIN,
      role: 'admin',
      exp: Date.now() + 60_000,
    });
    const editorLogin = 'pw-sec-editor';
    const editorCookie = await signSessionCookie({
      githubLogin: editorLogin,
      role: 'editor',
      exp: Date.now() + 60_000,
    });

    // Seed editor account via admin endpoint
    const seedRes = await request.post('/admin/users?/save', {
      maxRedirects: 0,
      headers: {
        Cookie: `${SESSION_COOKIE}=${adminCookie}`,
        Origin: baseURL!,
      },
      form: { githubLogin: editorLogin, role: 'editor' },
    });
    expect(seedRes.status()).toBe(200);

    try {
      // Editor can access content routes and receives Cache-Control: no-store
      const articlesRes = await request.get('/admin/articles', {
        headers: { Cookie: `${SESSION_COOKIE}=${editorCookie}` },
      });
      expect(articlesRes.status()).toBe(200);
      expect(articlesRes.headers()['cache-control']).toBe('no-store');

      // Editor is blocked (403) from /admin/users GET and POST actions
      const usersGet = await request.get('/admin/users', {
        headers: { Cookie: `${SESSION_COOKIE}=${editorCookie}` },
      });
      expect(usersGet.status()).toBe(403);

      const usersSave = await request.post('/admin/users?/save', {
        maxRedirects: 0,
        headers: {
          Cookie: `${SESSION_COOKIE}=${editorCookie}`,
          Origin: baseURL!,
        },
        form: { githubLogin: editorLogin, role: 'admin' },
      });
      expect(usersSave.status()).toBe(403);

      const usersDelete = await request.post('/admin/users?/delete', {
        maxRedirects: 0,
        headers: {
          Cookie: `${SESSION_COOKIE}=${editorCookie}`,
          Origin: baseURL!,
        },
        form: { githubLogin: 'someone' },
      });
      expect(usersDelete.status()).toBe(403);
    } finally {
      await request.post('/admin/users?/delete', {
        maxRedirects: 0,
        headers: {
          Cookie: `${SESSION_COOKIE}=${adminCookie}`,
          Origin: baseURL!,
        },
        form: { githubLogin: editorLogin },
      });
    }
  });
});
