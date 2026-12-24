import { expect, test } from '@playwright/test';
import { createClient } from '@libsql/client';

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
  test('contributions stay private and can be reviewed and deleted', async ({ page, request, baseURL }) => {
    const url = process.env.TURSO_DATABASE_URL ?? 'file:local.db';
    if (!url.startsWith('file:')) throw new Error('Contribution E2E tests require an isolated local database.');
    const db = createClient({ url });
    await db.execute('PRAGMA busy_timeout = 3000');
    const id = crypto.randomUUID();
    const message = `Private contribution ${id} ${'Long contribution text. '.repeat(120)} <script>alert(1)</script>`;
    const now = new Date().toISOString();
    const surroundingIds = Array.from({ length: 20 }, () => crypto.randomUUID());
    const sourceUrl = 'https://example.com/contribution-source';
    const insertContribution = 'INSERT INTO contributions (id, type, message, source_url, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)';
    try {
      await db.batch([
        { sql: insertContribution, args: [id, 'correction', message, sourceUrl, 'new', '2000-01-01T00:00:00.000Z', now] },
        ...surroundingIds.map((fixtureId) => ({ sql: insertContribution, args: [fixtureId, 'topic', 'Another contribution', null, 'new', now, now] })),
      ]);
      const anonymous = await request.get('/admin/contributions', { maxRedirects: 0 });
      expect(anonymous.status()).toBe(303);
      const anonymousDetail = await request.get(`/admin/contributions/${id}`, { maxRedirects: 0 });
      expect(anonymousDetail.status()).toBe(303);
      const form = await request.get('/contribute');
      expect(form.headers()['cache-control']).toContain('no-store');
      expect(await form.text()).not.toContain(message);
      const token = await signSessionCookie({ githubLogin: ADMIN_LOGIN, role: 'admin', exp: Date.now() + 3600_000 });
      await page.context().addCookies([{ name: SESSION_COOKIE, value: token, url: baseURL! }]);
      await page.setViewportSize({ width: 1440, height: 720 });
      await page.goto('/admin/contributions');
      const filters = page.getByRole('navigation', { name: 'Filter contributions by status' });
      await filters.getByRole('link', { name: 'New', exact: true }).click();
      await page.getByLabel('Rows per page').selectOption('30');
      const card = page.locator(`a[href^="/admin/contributions/${id}"]`);
      await expect(card).toBeVisible();
      await expect(card).toContainText(`Private contribution ${id}`);
      const listBounds = (await page.getByRole('region', { name: 'Contributions table', exact: true }).boundingBox())!;
      await card.scrollIntoViewIfNeeded();
      const scrollTop = await page.evaluate(() => window.scrollY);
      expect(scrollTop).toBeGreaterThan(0);
      await card.click();
      await expect(page).toHaveURL(new URL(`/admin/contributions/${id}?status=new`, baseURL).href);
      await expect(page.getByText(message, { exact: true })).toBeVisible();
      const detailBounds = (await page.getByRole('article').locator('xpath=..').boundingBox())!;
      expect(detailBounds.width).toBeCloseTo(listBounds.width, 0);
      expect(detailBounds.x).toBeCloseTo(listBounds.x, 0);
      await expect(page.locator('article script')).toHaveCount(0);
      await page.getByRole('link', { name: 'Back', exact: true }).click();
      await expect(filters.getByRole('link', { name: 'New', exact: true })).toHaveAttribute('aria-current', 'true');
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(scrollTop, 0);
      await card.click();
      await expect(page.getByRole('heading', { name: 'Correction', exact: true })).toBeVisible();
      await page.goBack();
      await expect(filters.getByRole('link', { name: 'New', exact: true })).toHaveAttribute('aria-current', 'true');
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(scrollTop, 0);
      await card.click();
      const article = page.getByRole('article');
      const review = page.getByRole('complementary', { name: 'Contribution review' });
      await expect(article.getByRole('link', { name: sourceUrl })).toHaveAttribute('href', sourceUrl);
      await page.setViewportSize({ width: 390, height: 844 });
      const mobileMessage = (await article.boundingBox())!;
      const mobileReview = (await review.boundingBox())!;
      expect(mobileReview.y).toBeGreaterThan(mobileMessage.y + mobileMessage.height);
      expect(mobileReview.width).toBeCloseTo(mobileMessage.width, 0);
      await page.setViewportSize({ width: 1440, height: 720 });
      await page.getByLabel('Review status').selectOption('resolved');
      await page.getByRole('button', { name: 'Save status' }).click();
      await expect(page.getByRole('status')).toHaveText('Status updated.');
      await page.reload();
      await expect(page.getByLabel('Review status')).toHaveValue('resolved');
      const moreActions = page.getByRole('button', { name: 'More actions' });
      const confirmDelete = page.getByRole('alertdialog', { name: 'Delete contribution?' });
      await moreActions.click();
      await page.getByRole('menuitem', { name: 'Delete contribution' }).click();
      await confirmDelete.getByRole('button', { name: 'Cancel' }).click();
      await expect(page.getByText(message, { exact: true })).toBeVisible();
      await moreActions.click();
      await page.getByRole('menuitem', { name: 'Delete contribution' }).click();
      await confirmDelete.getByRole('button', { name: 'Delete contribution' }).click();
      await expect(page).toHaveURL(new URL('/admin/contributions?status=new&deleted=1', baseURL).href);
      await expect(page.getByRole('status')).toHaveText('Contribution deleted.');
      await expect(card).toHaveCount(0);
    } finally {
      await db.batch([id, ...surroundingIds].map((fixtureId) => ({ sql: 'DELETE FROM contributions WHERE id = ?', args: [fixtureId] })));
      db.close();
    }
  });

  test('overview links its operational metrics to the matching management views', async ({ page, baseURL }) => {
    const token = await signSessionCookie({ githubLogin: ADMIN_LOGIN, role: 'admin', exp: Date.now() + 3600_000 });
    await page.context().addCookies([{ name: SESSION_COOKIE, value: token, url: baseURL! }]);
    await page.goto('/admin', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toHaveCount(1);
    await expect(page.getByRole('heading', { name: 'Requires attention' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Freshness totals' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Information inventory' })).toBeVisible();
    await page.getByRole('link', { name: 'Open the maintenance queue' }).click();
    await expect(page).toHaveURL(/\/admin\/health/);
    await expect(page.getByRole('heading', { level: 1, name: 'Resource Health' })).toBeVisible();
    await page.goto('/admin', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Create', exact: true }).press('Enter');
    await page.getByRole('menuitem', { name: 'Document', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/documents\/new$/);
  });

  test('admin navigation adapts to desktop and mobile layouts', async ({ page, baseURL }) => {
    const token = await signSessionCookie({ githubLogin: ADMIN_LOGIN, role: 'admin', exp: Date.now() + 3600_000 });
    await page.context().addCookies([{ name: SESSION_COOKIE, value: token, url: baseURL! }]);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/admin');
    await expect(page.locator('a[href="/admin/contributions?status=new"]').filter({ hasText: /^New\s+\d+$/ })).toBeVisible();
    const sidebar = page.getByRole('navigation', { name: 'Admin navigation', exact: true });
    await expect(sidebar).toBeVisible();
    const workspaceHeader = page.locator('header').filter({ has: page.getByRole('button', { name: 'Account menu' }) });
    await expect(workspaceHeader).toBeVisible();
    const account = page.getByRole('button', { name: 'Account menu' });
    const theme = page.getByRole('button', { name: 'Choose color theme' });
    await expect(account).toBeVisible();
    await expect(theme).toBeVisible();
    const accountBounds = await account.boundingBox();
    const themeBounds = await theme.boundingBox();
    expect(Math.abs(accountBounds!.y - themeBounds!.y)).toBeLessThan(5);
    expect(accountBounds!.y).toBeLessThan(64);
    await expect(workspaceHeader.getByRole('button', { name: 'Account menu' })).toBeVisible();
    await account.click();
    await expect(page.getByRole('link', { name: 'Account Settings' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sidebar.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
    await sidebar.getByRole('link', { name: 'Campus Map' }).click();
    await expect(page.getByRole('heading', { name: 'Campus Map', exact: true })).toBeVisible();
    await expect(workspaceHeader.getByRole('button', { name: 'Save changes', exact: true })).toBeVisible();
    await expect(workspaceHeader.getByRole('button', { name: 'Discard', exact: true })).toBeVisible();
    const tools = page.getByRole('toolbar', { name: 'Map editing tools' });
    const selectTool = tools.getByRole('button', { name: 'Select', exact: true });
    await expect(selectTool).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Save changes', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Discard', exact: true })).toBeDisabled();
    await expect(tools.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
    await tools.getByRole('button', { name: 'Draw', exact: true }).press('Enter');
    await page.getByRole('menuitemradio', { name: 'Walkway', exact: true }).click();
    await expect(tools.getByRole('button', { name: 'Draw walkway', exact: true })).toBeVisible();
    await expect(selectTool).toHaveAttribute('aria-pressed', 'false');
    await selectTool.click();
    await expect(sidebar.getByRole('link', { name: 'Campus Map' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible();
    const canvas = page.getByRole('region', { name: 'Campus map canvas' });
    const search = page.getByRole('searchbox', { name: 'Search buildings' });
    const canvasBounds = await canvas.boundingBox();
    const searchBounds = await search.boundingBox();
    expect(searchBounds!.x).toBeGreaterThan(canvasBounds!.x);
    expect(searchBounds!.x).toBeLessThan(canvasBounds!.x + canvasBounds!.width);
    await search.fill('Pimentel');
    await page.getByRole('complementary', { name: 'Map editor details' }).getByRole('button', { name: /Pimentel Hall/ }).click();
    const inspector = page.getByRole('complementary', { name: 'Map editor details' });
    await expect(inspector.getByRole('heading', { name: 'Pimentel Hall' })).toBeVisible();
    await expect(inspector.getByRole('tab', { name: 'Locations' })).toHaveAttribute('aria-selected', 'true');
    await inspector.getByRole('tab', { name: 'Details' }).click();
    const shortLabel = inspector.getByRole('textbox', { name: 'Short label' });
    const originalLabel = await shortLabel.inputValue();
    const floors = inspector.getByRole('spinbutton', { name: 'Floors' });
    const originalFloors = await floors.inputValue();
    await shortLabel.fill('Pimentel draft');
    await inspector.getByRole('tab', { name: 'Geometry' }).click();
    await expect(inspector.getByRole('spinbutton', { name: 'Label X' })).toBeVisible();
    await expect(inspector.getByRole('textbox', { name: 'SVG path' })).toBeHidden();
    await inspector.getByText('Advanced', { exact: true }).click();
    await expect(inspector.getByRole('textbox', { name: 'SVG path' })).toBeVisible();
    await inspector.getByRole('button', { name: 'Back to features' }).click();
    await inspector.getByRole('button', { name: /Pimentel Hall/ }).click();
    await expect(inspector.getByRole('tab', { name: 'Locations' })).toHaveAttribute('aria-selected', 'true');

    const locationName = `Test map location ${Date.now()}`;
    await page.setViewportSize({ width: 375, height: 812 });
    expect((await inspector.boundingBox())!.height).toBeLessThanOrEqual(812 * 0.42 + 1);
    await inspector.getByRole('button', { name: 'Add location' }).click();
    const addLocation = page.getByRole('dialog', { name: 'Add location' });
    await addLocation.getByRole('textbox', { name: 'Location name' }).fill(locationName);
    await addLocation.getByRole('textbox', { name: 'Floor', exact: true }).fill('Test floor');
    await addLocation.getByRole('button', { name: 'Save location' }).click();
    await expect(addLocation).toBeHidden();
    await expect(inspector.getByRole('heading', { name: 'Test floor' })).toBeVisible();
    const editLocation = inspector.getByRole('button', { name: `Edit ${locationName}` });
    await editLocation.click();
    const editDialog = page.getByRole('dialog', { name: 'Edit location' });
    await expect(editDialog.getByRole('textbox', { name: 'Location name' })).toHaveValue(locationName);
    await editDialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(editLocation).toBeFocused();
    page.once('dialog', (dialog) => dialog.accept());
    await inspector.getByRole('button', { name: `Delete ${locationName}` }).click();
    await expect(editLocation).toHaveCount(0);
    await inspector.getByRole('button', { name: 'Back to features' }).click();
    await inspector.getByRole('button', { name: /Pimentel Hall/ }).click();
    await inspector.getByRole('tab', { name: 'Details' }).click();
    await expect(shortLabel).toHaveValue('Pimentel draft');
    await floors.fill('8');
    await shortLabel.fill(originalLabel);
    await inspector.getByRole('button', { name: 'Back to features' }).click();
    await inspector.getByRole('button', { name: /Pimentel Hall/ }).click();
    await inspector.getByRole('tab', { name: 'Details' }).click();
    await expect(floors).toHaveValue('8');
    await floors.fill(originalFloors);
    await inspector.getByRole('button', { name: 'Back to features' }).click();
    await expect(search).toHaveValue('Pimentel');
    await page.setViewportSize({ width: 1280, height: 900 });

    const type = page.getByRole('combobox', { name: 'Feature type' });
    await type.click();
    await page.getByRole('option', { name: /^Walkways/ }).click();
    const walkwaySearch = page.getByRole('searchbox', { name: 'Search walkways' });
    await walkwaySearch.fill('Campus');
    const features = page.getByRole('region', { name: 'Map features' });
    const walkway = features.getByRole('button', { name: /Walkway/ }).last();
    await walkway.scrollIntoViewIfNeeded();
    const scrollTop = await features.evaluate((element) => element.scrollTop);
    expect(scrollTop).toBeGreaterThan(0);
    await walkway.click();
    await expect(page.getByRole('heading', { name: /Walkway #/ })).toBeVisible();
    await expect(inspector.getByRole('textbox', { name: 'SVG path' })).toBeHidden();
    await inspector.getByText('Advanced', { exact: true }).click();
    await expect(inspector.getByRole('textbox', { name: 'SVG path' })).toBeVisible();
    await inspector.getByRole('button', { name: 'Back to features' }).click();
    await expect(type).toContainText('Walkways');
    await expect(walkwaySearch).toHaveValue('Campus');
    await expect.poll(() => features.evaluate((element) => element.scrollTop)).toBeCloseTo(scrollTop, 0);
    await expect(walkway).toBeFocused();

    await page.setViewportSize({ width: 375, height: 812 });
    await expect(sidebar).toBeHidden();
    await expect(walkwaySearch).toBeVisible();
    const mobileCanvasBounds = await canvas.boundingBox();
    const mobileSearchBounds = await walkwaySearch.boundingBox();
    expect(mobileSearchBounds!.x).toBeGreaterThan(mobileCanvasBounds!.x);
    expect(mobileSearchBounds!.x + mobileSearchBounds!.width).toBeLessThanOrEqual(mobileCanvasBounds!.x + mobileCanvasBounds!.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await type.click();
    await page.getByRole('option', { name: /^Parks/ }).click();
    await features.getByRole('button').first().click();
    await expect(inspector.getByRole('heading', { name: 'Center' })).toBeVisible();
    await expect(inspector.getByRole('textbox', { name: 'Name', exact: true })).toBeVisible();
    await expect(inspector.getByRole('textbox', { name: 'SVG path' })).toBeHidden();
    await inspector.getByRole('button', { name: 'Back to features' }).click();
    await type.click();
    await page.getByRole('option', { name: /^Gates/ }).click();
    await features.getByRole('button').first().click();
    await expect(inspector.getByRole('heading', { name: 'Marker position' })).toBeVisible();
    await expect(inspector.getByRole('spinbutton', { name: 'X', exact: true })).toBeVisible();
    await expect(inspector.getByText('Advanced')).toHaveCount(0);
    await page.getByRole('button', { name: 'Admin navigation', exact: true }).click();
    const mobileNav = page.getByRole('navigation', { name: 'Admin mobile navigation' });
    await expect(mobileNav).toBeVisible();
    await mobileNav.getByRole('link', { name: 'Student Guides' }).click();
    await expect(page).toHaveURL(/\/admin\/articles\/?$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test('management lists share the workspace without losing search, pagination or row actions', async ({ page, baseURL }) => {
    const token = await signSessionCookie({ githubLogin: ADMIN_LOGIN, role: 'admin', exp: Date.now() + 3600_000 });
    await page.context().addCookies([{ name: SESSION_COOKIE, value: token, url: baseURL! }]);
    await page.setViewportSize({ width: 375, height: 812 });

    for (const [path, title, table] of [
      ['articles', 'Student Guides', 'Student guides'],
      ['documents', 'Documents', 'Documents'],
      ['directories', 'Directories', 'Directory collections'],
      ['contributions', 'Contributions', 'Contributions'],
      ['users', 'Users', 'Users'],
    ]) {
      await page.goto(`/admin/${path}`, { waitUntil: 'networkidle' });
      await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toHaveCount(1);
      await expect(page.getByRole('table', { name: table, exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/admin/articles', { waitUntil: 'networkidle' });
    const articles = page.getByRole('table', { name: 'Student guides' });
    const firstLink = articles.getByRole('link').first();
    const firstTitle = (await firstLink.textContent())!.trim();
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(firstLink).not.toHaveText(firstTitle);
    await page.getByRole('searchbox', { name: 'Search student guides' }).fill('no-such-guide-8675309');
    await expect(page.getByText('No records match these filters.')).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(firstLink).toHaveText(firstTitle);

    await articles.getByRole('button', { name: `Actions for ${firstTitle}` }).click();
    await expect(page.getByRole('link', { name: 'Edit', exact: true })).toHaveAttribute('href', (await firstLink.getAttribute('href'))!);
    const confirmation = page.waitForEvent('dialog').then(async (dialog) => {
      expect(dialog.message()).toBe('Delete this student guide?');
      await dialog.dismiss();
    });
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await confirmation;
    await expect(firstLink).toHaveText(firstTitle);
  });

  test('an admin can create and move a building entrance', async ({ page, request, baseURL }) => {
    const token = await signSessionCookie({ githubLogin: ADMIN_LOGIN, role: 'admin', exp: Date.now() + 3600_000 });
    await page.context().addCookies([{ name: SESSION_COOKIE, value: token, url: baseURL! }]);
    const name = `Test entrance ${Date.now()}`;
    let entranceId: number | undefined;
    const findEntrance = async () => {
      const response = await request.get('/api/v1/map');
      const map = await response.json();
      return (map.gates as Array<{ id: number; name: string; kind?: string; x: number }>).find((gate) => gate.name === name);
    };
    try {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto('/admin/map');
      const canvas = page.getByRole('application', { name: 'Interactive campus map editor' });
      const showEntrances = async () => {
        await page.getByRole('combobox', { name: 'Feature type' }).click();
        await page.getByRole('option', { name: /^Building entrances/ }).click();
      };
      const placeEntrance = async (entranceName = name) => {
        const tools = page.getByRole('toolbar', { name: 'Map editing tools' });
        await tools.getByRole('button', { name: 'Add marker', exact: true }).click();
        await page.getByRole('menuitemradio', { name: 'Building entrance', exact: true }).click();
        await expect(tools.getByRole('button', { name: 'Add building entrance', exact: true })).toBeVisible();
        const canvasBounds = await canvas.boundingBox();
        await canvas.click({ position: { x: canvasBounds!.width - 80, y: 100 } });
        await page.getByLabel('Entrance Name').fill(entranceName);
        await page.getByRole('button', { name: 'Create building entrance' }).click();
      };
      await placeEntrance();
      expect(await findEntrance()).toBeUndefined();
      const saveChanges = page.getByRole('button', { name: 'Save changes', exact: true });
      await expect(saveChanges).toBeEnabled();
      await page.getByRole('button', { name: 'Discard', exact: true }).click();
      await expect(saveChanges).toBeDisabled();
      await expect(page.getByRole('button', { name: `Select building entrance ${name}` })).toHaveCount(0);
      expect(await findEntrance()).toBeUndefined();

      await placeEntrance();
      expect(await findEntrance()).toBeUndefined();
      const inspector = page.getByRole('complementary', { name: 'Map editor details' });
      const x = inspector.getByRole('spinbutton', { name: 'X', exact: true });
      await expect(inspector.getByRole('heading', { name, exact: true })).toBeVisible();
      await expect(inspector.getByText('building entrance', { exact: true })).toBeVisible();
      await x.fill('123');
      await x.press('Enter');
      expect(await findEntrance()).toBeUndefined();
      await placeEntrance(`${name} second`);
      await inspector.getByRole('button', { name: 'More building entrance actions' }).click();
      page.once('dialog', (dialog) => dialog.accept());
      await page.getByRole('menuitem', { name: 'Delete building entrance' }).click();
      await expect(page.getByRole('button', { name: `Select building entrance ${name} second` })).toHaveCount(0);
      await showEntrances();
      await page.getByRole('button', { name, exact: true }).click();
      await expect(x).toHaveValue('123');
      await saveChanges.click();
      await expect.poll(async () => (await findEntrance())?.kind).toBe('building-entrance');
      entranceId = (await findEntrance())!.id;
      expect((await findEntrance())?.x).toBe(123);
      await page.reload();
      const marker = page.getByRole('button', { name: `Select building entrance ${name}` });
      await expect(marker.locator('circle')).toHaveAttribute('r', '4');
      await showEntrances();
      await page.getByRole('button', { name, exact: true }).click();
      await x.fill('456');
      await saveChanges.click();
      await expect.poll(async () => (await findEntrance())?.x).toBe(456);
      expect((await findEntrance())?.kind).toBe('building-entrance');
      await page.goto('/map');
      const publicEntrance = page.locator(`svg g[data-gate-name="${name}"]`);
      await expect(publicEntrance.locator('circle')).toHaveAttribute('r', '4');
      await expect(publicEntrance.locator('text')).toHaveCount(0);
    } finally {
      if (entranceId) await request.post('/admin/map?/deleteGate', {
        headers: { Origin: baseURL!, Cookie: `${SESSION_COOKIE}=${token}` },
        form: { id: String(entranceId) },
      });
    }
  });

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
      const detailsButton = page.getByRole('button', { name: 'Details', exact: true });
      const reviewButton = page.getByRole('button', { name: 'Review', exact: true });
      const toolbar = page.getByRole('toolbar', { name: 'Formatting toolbar' });
      await expect(toolbar.getByRole('button', { name: 'Insert Geary resource' })).toBeVisible();
      await expect(toolbar.getByRole('button', { name: /^(Details|Review)$/ })).toHaveCount(0);
      await detailsButton.click();
      const details = page.getByRole('dialog', { name: 'Details' });
      await expect(details.getByRole('textbox', { name: 'Title' })).toHaveValue(title);
      await expect(details.getByRole('combobox', { name: 'Category' })).toHaveValue('academics');
      await details.getByRole('textbox', { name: 'Source 1 label' }).fill('Editor test source');
      await details.getByRole('textbox', { name: 'Source 1 URL' }).fill('https://example.com/source');
      await details.getByRole('button', { name: 'Done' }).click();
      await reviewButton.click();
      const review = page.getByRole('dialog', { name: 'Review' });
      const toggle = review.getByRole('checkbox', { name: 'Show your verification on the article' });
      await expect(toggle).not.toBeChecked();
      const preview = review.getByText(/^Verified by /);
      await expect(preview).toBeVisible();
      const verifierText = await preview.innerText();
      await toggle.check();
      await expect(review.getByRole('button', { name: 'Verify without editing' })).toBeDisabled();
      await review.getByRole('combobox', { name: 'Article Type' }).selectOption('evergreen');
      await review.getByRole('button', { name: 'Done' }).click();
      await page.getByRole('button', { name: 'Save changes' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
      await page.goto(`/guides/${slug}`);
      await expect(page.getByText(/^Last verified \d{4}-\d{2}-\d{2}$/)).toBeVisible();
      await expect(page.getByText(verifierText, { exact: true })).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'Editor test source' })).toHaveAttribute('href', 'https://example.com/source');
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/admin/articles/${slug}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      await reviewButton.click();
      await expect(review.getByRole('combobox', { name: 'Article Type' })).toHaveValue('evergreen');
      const confirmed = page.waitForResponse((response) => response.url().endsWith('?/verify') && response.request().method() === 'POST');
      await review.getByRole('button', { name: 'Verify without editing' }).click();
      expect((await confirmed).ok()).toBeTruthy();
      await expect(review).toBeHidden();
      await reviewButton.click();
      await toggle.uncheck();
      await review.getByRole('button', { name: 'Done' }).click();
      await page.getByRole('button', { name: 'Save changes' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
      await page.goto(`/guides/${slug}`);
      await expect(page.getByText(/^Last verified \d{4}-\d{2}-\d{2}$/)).toHaveCount(0);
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
      '/admin/health',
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
      {
        path: '/admin/health?/verify',
        form: { resourceType: 'guide', resourceId: 'blocked' },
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
