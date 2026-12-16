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
  test('an admin can preview, publish, and remove article verification', async ({ page, request, baseURL }) => {
    const token = await signSessionCookie({ githubLogin: ADMIN_LOGIN, role: 'admin', exp: Date.now() + 3600_000 });
    await page.context().addCookies([{ name: SESSION_COOKIE, value: token, url: baseURL! }]);
    const title = `Verification Test ${Date.now()}`;
    const created = await request.post('/admin/articles/new', {
      headers: { Accept: 'text/html', Origin: baseURL!, Cookie: `${SESSION_COOKIE}=${token}` },
      form: { title, category: 'academics', body: 'A verification test.' },
      maxRedirects: 0,
    });
    expect(created.status(), `URL: ${created.url()} body: ${(await created.text()).slice(0, 1200)}`).toBe(303);
    const location = created.headers().location;
    expect(location).toBeTruthy();
    const slug = location.split('/').pop()!.split('?')[0];
    try {
      await page.goto(`/admin/articles/${slug}`);
      const toggle = page.getByRole('checkbox', { name: 'Show your verification on the article' });
      await expect(toggle).not.toBeChecked();
      const preview = page.getByText(/^Verified by /);
      await expect(preview).toBeVisible();
      const verifierText = await preview.innerText();
      await toggle.check();
      await expect(page.getByRole('button', { name: 'Confirm updated' })).toBeDisabled();
      await page.getByRole('button', { name: 'Save changes' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
      await page.goto(`/articles/${slug}`);
      await expect(page.getByText(verifierText, { exact: true })).toBeVisible();
      await page.goto(`/admin/articles/${slug}`);
      await toggle.uncheck();
      await page.getByRole('button', { name: 'Save changes' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
      await page.goto(`/articles/${slug}`);
      await expect(page.getByText(verifierText, { exact: true })).toHaveCount(0);
    } finally {
      await request.post('/admin/articles?/delete', { headers: { Origin: baseURL!, Cookie: `${SESSION_COOKIE}=${token}` }, form: { slug } });
    }
  });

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

    // POST /admin/login?/github sets HttpOnly SameSite=Lax state cookie and redirects to GitHub
    const loginRes = await fetch(`${baseURL}/admin/login?/github`, {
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

  test('provisions editor via invite link, authenticates by password, enforces RBAC, and sets no-store', async ({
    request,
    baseURL,
  }) => {
    const adminCookie = await signSessionCookie({
      githubLogin: ADMIN_LOGIN,
      role: 'admin',
      exp: Date.now() + 60_000,
    });
    const editorEmail = `pw-editor-${Date.now()}@bulsu.edu.ph`;
    const editorPassword = 'Secure-Editor-Password-123!';

    // Admin generates a one-time invite link
    const inviteRes = await request.post('/admin/users?/inviteEditor', {
      maxRedirects: 0,
      headers: {
        Cookie: `${SESSION_COOKIE}=${adminCookie}`,
        Origin: baseURL!,
      },
      form: { email: editorEmail },
    });
    expect(inviteRes.status()).toBe(200);
    const inviteBody = await inviteRes.text();
    const tokenMatch = inviteBody.match(/\/admin\/invite\/([A-Za-z0-9_-]+)/);
    expect(tokenMatch?.[1]).toBeTruthy();
    const inviteToken = tokenMatch![1];

    try {
      // Wrong password rejected (401) before or after invite acceptance
      const badLoginRes = await fetch(`${baseURL}/admin/login?/password`, {
        method: 'POST',
        redirect: 'manual',
        headers: {
          Accept: 'text/html',
          Origin: baseURL!,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ email: editorEmail, password: 'wrong-password-123' }).toString(),
      });
      expect(badLoginRes.status).toBe(401);

      // Editor accepts invite and sets password
      const acceptRes = await fetch(`${baseURL}/admin/invite/${inviteToken}`, {
        method: 'POST',
        redirect: 'manual',
        headers: {
          Accept: 'text/html',
          Origin: baseURL!,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ password: editorPassword, confirmPassword: editorPassword }).toString(),
      });
      expect(acceptRes.status).toBe(303);
      expect(acceptRes.headers.get('location')).toBe('/admin');

      // Valid email + password login issues editor session cookie
      const loginRes = await fetch(`${baseURL}/admin/login?/password`, {
        method: 'POST',
        redirect: 'manual',
        headers: {
          Accept: 'text/html',
          Origin: baseURL!,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ email: editorEmail, password: editorPassword }).toString(),
      });
      expect(loginRes.status).toBe(303);
      const setCookie = loginRes.headers.get('set-cookie') ?? '';
      const editorCookieMatch = setCookie.match(new RegExp(`${SESSION_COOKIE}=([^;]+)`));
      expect(editorCookieMatch?.[1]).toBeTruthy();
      const editorCookie = editorCookieMatch![1];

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

      const usersAddAdmin = await request.post('/admin/users?/addAdmin', {
        maxRedirects: 0,
        headers: {
          Cookie: `${SESSION_COOKIE}=${editorCookie}`,
          Origin: baseURL!,
        },
        form: { githubLogin: 'someone' },
      });
      expect(usersAddAdmin.status()).toBe(403);

      const usersInvite = await request.post('/admin/users?/inviteEditor', {
        maxRedirects: 0,
        headers: {
          Cookie: `${SESSION_COOKIE}=${editorCookie}`,
          Origin: baseURL!,
        },
        form: { email: 'another@bulsu.edu.ph' },
      });
      expect(usersInvite.status()).toBe(403);
    } finally {
      const usersPage = await request.get('/admin/users', {
        headers: { Cookie: `${SESSION_COOKIE}=${adminCookie}` },
      });
      const usersHtml = await usersPage.text();
      const rowMatch = usersHtml.match(
        new RegExp(`${editorEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?name="id" value="([^"]+)"`),
      );
      if (rowMatch?.[1]) {
        await request.post('/admin/users?/deleteEditor', {
          maxRedirects: 0,
          headers: {
            Cookie: `${SESSION_COOKIE}=${adminCookie}`,
            Origin: baseURL!,
          },
          form: { id: rowMatch[1] },
        });
      }
    }
  });

  test('applies baseline security headers on public and admin responses', async ({ request }) => {
    const publicRes = await request.get('/');
    expect(publicRes.headers()['x-content-type-options']).toBe('nosniff');
    expect(publicRes.headers()['x-frame-options']).toBe('DENY');
    expect(publicRes.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(publicRes.headers()['permissions-policy']).toBe('camera=(), microphone=(), geolocation=()');
    const publicCsp = publicRes.headers()['content-security-policy'] ?? '';
    expect(publicCsp).toContain("object-src 'none'");
    expect(publicCsp).toContain("frame-ancestors 'none'");
    expect(publicCsp).toMatch(/script-src[^;]*'nonce-[^']+'/);
    expect(publicCsp).not.toMatch(/script-src[^;]*'unsafe-inline'/);

    const adminRes = await request.get('/admin/login');
    expect(adminRes.headers()['x-content-type-options']).toBe('nosniff');
    expect(adminRes.headers()['x-frame-options']).toBe('DENY');
    expect(adminRes.headers()['content-security-policy']).toContain("form-action 'self' https://github.com");
    expect(adminRes.headers()['cache-control']).toBe('no-store');
  });

  test('shows account menu on public pages only when authenticated and prevents CDN caching', async ({
    request,
  }) => {
    const anonRes = await request.get('/');
    expect(anonRes.status()).toBe(200);
    expect(anonRes.headers()['cache-control']).toContain('s-maxage=');
    const anonHtml = await anonRes.text();
    expect(anonHtml).not.toContain('aria-label="Account menu"');

    const adminCookie = await signSessionCookie({
      githubLogin: ADMIN_LOGIN,
      role: 'admin',
      exp: Date.now() + 60_000,
    });
    const authRes = await request.get('/', {
      headers: { Cookie: `${SESSION_COOKIE}=${adminCookie}` },
    });
    expect(authRes.status()).toBe(200);
    expect(authRes.headers()['cache-control']).toBe('private, no-store');
    const authHtml = await authRes.text();
    expect(authHtml).toContain('aria-label="Account menu"');
    expect(authHtml).toContain(`@${ADMIN_LOGIN}`);
  });
});
