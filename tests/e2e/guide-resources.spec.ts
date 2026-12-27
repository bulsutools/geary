import { expect, test, type Page } from '@playwright/test';

async function signIn(page: Page, baseURL: string) {
  // The fixture uses the local Playwright server and its disposable seeded database.
  expect(process.env.TURSO_DATABASE_URL).toMatch(/^file:/);
  const { ADMIN_SESSION_COOKIE, createSessionToken } = await import('../../src/lib/server/auth');
  const githubLogin = (process.env.ADMIN_GITHUB_USERNAMES ?? 'ci-admin').split(',')[0]!.trim().replace(/^@/, '').toLowerCase();
  const token = await createSessionToken(
    { githubLogin, role: 'admin' }, process.env.SESSION_SECRET ?? 'pw-security-test-secret-0123456789',
  );
  await page.context().addCookies([{ name: ADMIN_SESSION_COOKIE, value: token, url: baseURL }]);
}

async function insertResourceCard(page: Page, domain: string, search: string, id: string, title?: string) {
  await page.getByRole('button', { name: 'Insert Geary resource' }).click();
  const dialog = page.getByRole('dialog', { name: 'Insert Geary resource' });
  await dialog.getByRole('combobox', { name: 'Resource type' }).click();
  await page.locator('[role="option"][data-value="' + domain + '"]').click();
  await dialog.getByRole('searchbox').fill(search);
  await dialog.getByRole('combobox', { name: 'Destination', exact: true }).click();
  await page.locator('[role="option"][data-value="' + id + '"]').click();
  if (title) await dialog.getByLabel('Card title (optional)').fill(title);
  await dialog.getByRole('button', { name: 'Insert card', exact: true }).click();
}

test('shows all five resource types in the guide Markdown editor and public guide', async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  const slug = 'relationship-authoring-guide-fixture';
  const cards = {
    'Guide fixture': '/guides/bulsu-library-guide',
    'Directory fixture': '/directories/satellite-campus-offices',
    'Map fixture': '/map?building=pimentel-hall',
    'Calendar fixture': '/calendar?month=2027-04&event=2027-04-10',
  };
  const markdown = Object.entries(cards).map(([label, href]) => ['```geary-card', JSON.stringify({ label, href }), '```'].join('\n'));
  const response = await page.request.post('/admin/articles/' + slug + '?/save', {
    form: { title: 'Relationship authoring guide fixture', category: 'academics', body: ['## Fixture procedure\n\nRead this before requesting a replacement.', ...markdown].join('\n\n') },
    headers: { Origin: baseURL! },
  });
  expect(response.ok()).toBe(true);
  await page.goto('/admin/articles/' + slug);
  const editor = page.getByLabel('Article content editor');
  await editor.getByText('Read this before requesting a replacement.', { exact: true }).click();
  await page.keyboard.press('End');
  await page.keyboard.insertText(' ');
  await insertResourceCard(page, 'document', 'Student ID', 'student-id-replacement', 'Replacement instructions');
  await expect(editor.locator('p + [data-geary-card]').getByRole('link', { name: /Replacement instructions/ })).toBeVisible();
  await expect(editor.getByRole('link', { name: 'Replacement instructions' })).toBeVisible();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.reload();
  await expect(editor.getByRole('link', { name: 'Replacement instructions' })).toHaveAttribute('href', '/documents/student-id-replacement');
  for (const [label, href] of Object.entries(cards)) {
    await expect(editor.getByRole('link', { name: label })).toHaveAttribute('href', href);
  }
  await page.goto('/guides/' + slug);
  for (const [label, href] of Object.entries(cards)) {
    await expect(page.getByRole('link', { name: label })).toHaveAttribute('href', href);
  }
  await page.getByRole('link', { name: 'Replacement instructions' }).click();
  await expect(page).toHaveURL(/\/documents\/student-id-replacement$/);
});

test('the relationship manager is gone and guide resource search loads on demand', async ({ page, request, baseURL }) => {
  const resourceUrl = '/admin/guide-resources?domain=document&q=student+id';
  const anonymous = await request.get(resourceUrl, { maxRedirects: 0 });
  expect(anonymous.status()).toBe(303);
  await signIn(page, baseURL!);
  expect((await page.request.get('/admin/integrations')).status()).toBe(404);
  expect((await page.request.get('/admin/integrations/impact?domain=guide&id=fixture')).status()).toBe(404);
  expect((await page.request.get('/admin/references')).status()).toBe(404);
  await page.goto('/admin');
  await expect(page.getByRole('navigation', { name: 'Admin navigation', exact: true }).getByRole('link', { name: 'References' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Reference index' })).toHaveCount(0);

  const searches: string[] = [];
  page.on('request', (request) => { if (request.url().includes('/admin/guide-resources?')) searches.push(request.url()); });
  const guide = 'academic-load-prerequisites-and-residency';
  await page.goto('/admin/articles/' + guide);
  const body = page.getByLabel('Article content editor');
  const heading = body.getByRole('heading', { name: 'File a class petition', exact: true });
  await expect(heading).toBeVisible();
  await expect(page.getByRole('link', { name: 'Integration', exact: true })).toHaveCount(0);
  await expect(body.locator('[data-geary-card]').getByRole('link', { name: /Application of Petitioned Classes/ })).toHaveCount(2);
  expect(searches).toEqual([]);

  await heading.click();
  await insertResourceCard(page, 'document', 'Student ID', 'student-id-replacement', 'Student ID resource fixture');
  expect(searches.length).toBeGreaterThan(0);
  await expect(body.locator('[data-geary-card]').getByRole('link', { name: /Student ID resource fixture/ })).toBeVisible();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.goto('/guides/' + guide);
  const next = page.locator('#file-a-class-petition').locator('xpath=following-sibling::*[1]');
  await expect(next.getByRole('link', { name: /Student ID resource fixture/ })).toHaveAttribute('href', '/documents/student-id-replacement');
  await expect(page.locator('article a[href^="/calendar?"]').getByText(/Application of Petitioned Classes/)).toHaveCount(2);
});

test('document offices are selected from the directory and link to matching map locations', async ({ page, baseURL }) => {
  expect(process.env.TURSO_DATABASE_URL).toMatch(/^file:/);
  const { createClient } = await import('@libsql/client');
  const db = createClient({ url: process.env.TURSO_DATABASE_URL! });
  await db.execute('PRAGMA busy_timeout = 5000;');
  await db.execute({
    sql: 'INSERT OR IGNORE INTO map_locations (id, building_id, name, floor, category, keywords_json, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
    args: ['flores-hall::office-of-the-student-affairs-and-services', 'flores-hall', 'Office of the Student Affairs and Services (OSAS)', '2nd Floor', 'student-services', '[]', 999],
  });
  db.close();
  await page.goto('/documents/transcript-of-records');
  const issuer = page.getByRole('region', { name: 'Issuing Office' });
  await expect(issuer.getByText('Office of the University Registrar')).toBeVisible();
  await expect(issuer.getByRole('link', { name: /Office of the University Registrar on the Main Campus map/ })).toHaveAttribute('href', '/map?building=flores-hall&location=registrar');
  const procedure = page.getByRole('region', { name: 'Request Procedure' });
  await expect(procedure.getByText(/College Dean's Office, E-Library, Accounting Office, OSAS, and Registrar/)).toBeVisible();
  await expect(procedure.getByRole('link', { name: /Cashier's Office on the Main Campus map/ })).toHaveAttribute('href', '/map?building=flores-hall&location=flores-cashier');
  await page.goto('/directories/satellite-campus-offices?record=main-campus-office-of-the-university-registrar');
  const linkedEntry = page.locator('[data-linked-record]:visible');
  await expect(linkedEntry).toContainText('Office of the University Registrar');
  await expect(linkedEntry).toBeInViewport();
  await expect(linkedEntry).toBeFocused();
  await expect(page.getByRole('table').getByRole('row').nth(2)).toBeVisible();
  await expect(page.getByRole('searchbox', { name: 'Search directory' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'View all entries' })).toHaveCount(0);
  await linkedEntry.getByRole('button', { name: /Office of the University Registrar/ }).click();
  const office = page.getByRole('dialog', { name: 'Office of the University Registrar' });
  await expect(office).toBeVisible();
  await expect(office.getByRole('button', { name: 'Suggest an edit', exact: true })).toBeVisible();
  await expect(office.getByRole('link', { name: /Transcript of Records/ })).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/directories/student-organizations?record=univedcom');
  await expect(linkedEntry).toContainText('United Values Education Community');
  await expect(linkedEntry).toBeInViewport();
  await expect(linkedEntry).toBeFocused();
  await expect(page.getByText('Society of Elementary Education Students', { exact: true }).filter({ visible: true })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, baseURL!);
  const located = await page.request.post('/admin/directories/relationships', {
    headers: { Origin: baseURL! },
    form: { kind: 'located-at', sourceId: 'record:satellite-campus-offices:main-campus-office-of-the-student-affairs-and-services-main-campus', targetId: 'location:flores-hall::office-of-the-student-affairs-and-services' },
  });
  expect(located.ok()).toBe(true);
  await page.goto('/admin/documents/certificate-of-good-moral-character');
  const osasName = 'Office of the Student Affairs and Services (OSAS)';
  const issuingCombo = page.getByRole('combobox', { name: 'Issuing office', exact: true });
  await issuingCombo.fill('Office of the Student Affairs');
  await page.getByRole('option', { name: osasName }).click();
  const step1Combo = page.getByRole('combobox', { name: 'Step 1 office', exact: true });
  await step1Combo.fill('Office of the Student Affairs');
  await page.getByRole('option', { name: osasName }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Document saved.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Step 1 office', exact: true })).toHaveValue(osasName);
  await page.goto('/documents/certificate-of-good-moral-character');
  await expect(page.getByRole('region', { name: 'Issuing Office' }).getByRole('link', { name: /on the Main Campus map/ })).toHaveAttribute('href', '/map?building=flores-hall&location=office-of-the-student-affairs-and-services');
});

test('map location details show documents issued by the office', async ({ page }) => {
  await page.goto('/map?building=flores-hall&location=registrar');
  await page.getByRole('button', { name: /Office of the University Registrar/ }).click();
  const details = page.getByRole('dialog', { name: 'Office of the University Registrar' });
  await expect(details.getByRole('heading', { name: 'Related', exact: true })).toHaveCount(1);
  await expect(details.getByText('Documents issued here')).toHaveCount(0);
  await expect(details.getByRole('link', { name: /Transcript of Records/ })).toHaveAttribute('href', '/documents/transcript-of-records');
});

test('directory columns and entry values can be edited and rendered with icon links', async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  const slug = 'directory-columns-fixture-' + crypto.randomUUID();
  await page.setViewportSize({ width: 1500, height: 680 });
  await page.goto('/admin/directories');
  await page.getByRole('link', { name: 'New directory' }).click();
  await expect(page.getByRole('tab', { name: 'Settings' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill('Directory columns fixture');
  const slugInput = page.getByRole('textbox', { name: 'URL slug' });
  await expect(slugInput).toHaveValue('directory-columns-fixture');
  await slugInput.fill(slug);
  await page.getByRole('textbox', { name: 'Description' }).fill('A local directory fixture.');
  await page.getByRole('button', { name: 'Add source' }).click();
  await page.getByRole('textbox', { name: 'Source name' }).fill('Fixture');
  await page.getByRole('button', { name: 'Create directory' }).click();
  await expect(page).toHaveURL(new URL('/admin/directories/' + slug, baseURL).href);
  await expect(page.getByRole('tab', { name: 'Records' })).toHaveAttribute('aria-selected', 'true');
  const recordsBounds = (await page.getByRole('table').locator('xpath=..').boundingBox())!;
  await page.getByRole('tab', { name: 'Settings' }).click();
  const settingsBounds = (await page.locator('form[action="?/saveCollection"]').boundingBox())!;
  expect(settingsBounds.width).toBeCloseTo(recordsBounds.width, 0);
  expect(settingsBounds.x).toBeCloseTo(recordsBounds.x, 0);
  const directoryDetails = page.getByRole('region', { name: 'Directory details' });
  const display = page.getByRole('region', { name: 'Display' });
  const sources = page.getByRole('region', { name: 'Sources' });
  const displayBounds = (await display.boundingBox())!;
  const dateBounds = (await page.getByRole('region', { name: 'Last updated' }).boundingBox())!;
  const detailsBounds = (await directoryDetails.boundingBox())!;
  expect(displayBounds.x).toBeGreaterThan(detailsBounds.x);
  expect(displayBounds.height).toBeCloseTo(dateBounds.height, 0);
  expect(dateBounds.y + dateBounds.height).toBeCloseTo(detailsBounds.y + detailsBounds.height, 0);
  expect((await sources.boundingBox())!.width).toBeCloseTo(settingsBounds.width, 0);
  await expect(sources.getByRole('textbox', { name: 'Source name' })).toHaveValue('Fixture');
  await directoryDetails.getByRole('textbox', { name: 'Directory notes (optional)' }).fill('A settings draft');
  await page.getByRole('tab', { name: 'Columns' }).click();
  const columnsBounds = (await page.locator('form[action="?/saveColumns"]').boundingBox())!;
  expect(columnsBounds.width).toBeCloseTo(recordsBounds.width, 0);
  expect(columnsBounds.x).toBeCloseTo(recordsBounds.x, 0);
  const columns = page.getByRole('group', { name: 'Columns', exact: true });
  await page.getByRole('button', { name: 'Add column' }).click();
  const columnLabel = columns.getByRole('textbox', { name: 'Column label' });
  await expect(columnLabel).toBeFocused();
  await columnLabel.fill('Category / College');
  const category = columns.getByRole('button', { name: 'Edit Category / College column' });
  await columns.getByRole('button', { name: 'Edit Name column' }).click();
  await expect(columnLabel).toHaveValue('Name');
  await category.click();
  await expect(columnLabel).toHaveValue('Category / College');
  await page.getByRole('button', { name: 'Save columns' }).click();
  await expect(page.getByText('Changes saved.')).toBeVisible();
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page.getByRole('textbox', { name: 'Directory notes (optional)' })).toHaveValue('A settings draft');
  await page.goto('/admin/directories/' + slug);
  await page.getByRole('tab', { name: 'Settings' }).click();
  const notes = page.getByRole('textbox', { name: 'Directory notes (optional)' });
  await expect(notes).toHaveValue('');
  await notes.fill('Directory notes saved through Settings.');
  await page.setViewportSize({ width: 390, height: 844 });
  expect((await display.boundingBox())!.y).toBeGreaterThan((await directoryDetails.boundingBox())!.y);
  const picker = display.getByRole('button', { name: /Directory icon/ });
  await picker.click();
  await page.getByRole('button', { name: 'Campus', exact: true }).click();
  const detailsSwitch = display.getByRole('switch', { name: 'Open entry details from the name' });
  await detailsSwitch.click();
  await sources.getByRole('button', { name: 'Add source' }).click();
  await sources.getByRole('textbox', { name: 'Source name' }).last().fill('Campus reference');
  await sources.getByRole('textbox', { name: 'Source URL' }).last().fill('https://example.org/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByRole('status')).toHaveText('Changes saved.');
  await page.reload();
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(notes).toHaveValue('Directory notes saved through Settings.');
  await expect(picker).toHaveAccessibleName('Directory icon: Campus');
  await expect(detailsSwitch).toBeChecked();
  await expect(sources.getByRole('textbox', { name: 'Source URL' }).last()).toHaveValue('https://example.org/');
  await sources.getByRole('button', { name: 'Remove source Campus reference' }).click();
  await detailsSwitch.click();
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByRole('status')).toHaveText('Changes saved.');
  await page.setViewportSize({ width: 1500, height: 680 });
  await page.getByRole('tab', { name: 'Columns' }).click();
  await category.click();
  await columns.getByRole('combobox', { name: 'Column type', exact: true }).click();
  await page.getByRole('option', { name: 'Category / College', exact: true }).click();
  const handle = columns.getByRole('button', { name: 'Reorder Category / College' });
  const links = columns.getByRole('button', { name: 'Reorder Links' });
  await handle.dragTo(links, { targetPosition: { x: 20, y: 2 } });
  await expect(columns.getByRole('listitem').nth(3)).toContainText('Category / College');
  await columns.getByRole('button', { name: 'More actions for Category / College column' }).click();
  await page.getByRole('menuitem', { name: 'Move up' }).click();
  await expect(columns.getByRole('listitem').nth(2)).toContainText('Category / College');
  await page.getByRole('button', { name: 'Save columns' }).click();
  await expect(page.getByText('Changes saved.')).toBeVisible();

  await page.getByRole('button', { name: 'Add record' }).click();
  await expect(page.getByRole('dialog', { name: 'New record' })).toBeVisible();
  const entry = page.locator('form[action="?/saveRecord"]');
  await entry.getByRole('textbox', { name: 'Name', exact: true }).fill('Fixture publication');
  await entry.getByRole('combobox', { name: 'Group type', exact: true }).click();
  await page.getByRole('option', { name: 'College', exact: true }).click();
  await entry.getByRole('textbox', { name: 'College name' }).fill('Fixture College');
  await entry.getByRole('textbox', { name: 'College abbreviation' }).fill('FC');
  await entry.getByRole('button', { name: 'Add link' }).click();
  await entry.getByRole('combobox', { name: 'Type', exact: true }).click();
  await page.getByRole('option', { name: 'Email', exact: true }).click();
  await entry.getByRole('textbox', { name: 'Accessible label' }).fill('Email the publication');
  const email = entry.getByRole('textbox', { name: 'Email address' });
  await expect(email).toHaveAttribute('type', 'email');
  await email.fill('fixture@example.com');
  await entry.getByRole('button', { name: 'Save record' }).click();
  await expect(entry).toHaveCount(0);
  await page.getByRole('tab', { name: 'Columns' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  if (await category.getAttribute('aria-expanded') === 'false') await category.click();
  await expect(columns.getByText('Type locked because records have saved values.')).toBeVisible();
  await expect(columns.getByRole('combobox', { name: 'Column type' })).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await columns.getByRole('button', { name: 'More actions for Category / College column' }).click();
  const confirmation = page.waitForEvent('dialog');
  const remove = page.getByRole('menuitem', { name: 'Remove column' }).click();
  const dialog = await confirmation;
  await dialog.dismiss();
  await remove;
  expect(dialog.message()).toContain('1 record');
  await expect(category).toBeVisible();
  await page.setViewportSize({ width: 1500, height: 680 });
  await page.getByRole('tab', { name: 'Records' }).click();
  const search = page.getByRole('searchbox', { name: 'Search records' });
  await search.fill('Fixture');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Edit Fixture publication' }).click();
  const panel = page.getByRole('dialog', { name: 'Edit record' });
  await expect(panel).toBeVisible();
  expect((await panel.boundingBox())?.width).toBeCloseTo(390);
  await expect.poll(async () => (await panel.boundingBox())?.x).toBeCloseTo(0);
  await expect(email).toHaveValue('fixture@example.com');
  await entry.getByRole('button', { name: 'Save record' }).click();
  await expect(entry).toHaveCount(0);
  await expect(search).toHaveValue('Fixture');
  await page.getByRole('button', { name: 'More actions for Fixture publication' }).click();
  const deleteItem = page.getByRole('menuitem', { name: 'Delete record' });
  await expect(deleteItem).toBeVisible();
  page.once('dialog', (dialog) => dialog.dismiss());
  await deleteItem.click();
  await expect(page.getByRole('button', { name: 'Edit Fixture publication' })).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/directories/' + slug);
  const table = page.getByRole('table');
  await expect(table.getByRole('columnheader', { name: 'Category / College' })).toBeVisible();
  await expect(table.getByText('Fixture College (FC)')).toBeVisible();
  const emailButton = table.getByRole('button', { name: 'Email the publication' });
  await expect(emailButton).toBeVisible();
  await expect(emailButton.locator('svg')).toBeVisible();
  await expect(emailButton).toHaveText('');
});

test('former campus map directory redirects to standalone map and map edits persist', async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto('/directories');
  await expect(page.getByRole('link', { name: /Campus Map Directory/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /University Documents/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Academic Calendar (A.Y. 2026-2027)' })).toHaveCount(0);
  await page.goto('/admin/directories');
  await expect(page.getByRole('link', { name: /Campus Map Directory/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Academic Calendar (A.Y. 2026-2027)' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Student Organizations/ })).toBeVisible();
  await page.goto('/directories/campus-map-directory?record=flores-hall');
  await expect(page).toHaveURL(/\/map\?building=flores-hall$/);
  await page.goto('/admin/directories/campus-map-directory?record=flores-hall');
  await expect(page).toHaveURL(/\/admin\/map\?building=flores-hall$/);
  const inspector = page.getByRole('complementary', { name: 'Map editor details' });
  await inspector.getByRole('button', { name: 'Short label' }).click();
  await inspector.getByRole('textbox', { name: 'Short label' }).fill('Flores Test');
  await inspector.getByRole('textbox', { name: 'Short label' }).press('Enter');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save changes', exact: true })).toBeDisabled();
  const mapResponse = await page.request.get('/api/v1/map');
  const map = await mapResponse.json();
  const building = map.buildings.find((item: { id: string }) => item.id === 'flores-hall');
  expect(building.shortLabel).toBe('Flores Test');
});

test('former university documents directory redirects to standalone documents', async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.goto('/directories/university-documents');
  await expect(page).toHaveURL(/\/documents$/);
  await page.goto('/admin/directories/university-documents?record=transcript-of-records');
  await expect(page).toHaveURL(/\/admin\/documents\/transcript-of-records$/);
  await page.getByRole('textbox', { name: 'Document Name' }).fill('Transcript canonical fixture');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Document saved.')).toBeVisible();
  await page.goto('/documents/transcript-of-records');
  await expect(page.getByRole('heading', { level: 1, name: 'Transcript canonical fixture' })).toBeVisible();
  await page.goto('/admin/documents/transcript-of-records');
  await expect(page.getByRole('textbox', { name: 'Document Name' })).toHaveValue('Transcript canonical fixture');
});

test('former academic calendar directory redirects to standalone calendar', async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  const redirect = await page.request.get('/directories/academic-calendar-ay-2026-2027?record=2027-04-10', { maxRedirects: 0 });
  expect(redirect.status()).toBe(301);
  expect(redirect.headers()['location']).toBe('/calendar?event=2027-04-10');
  await page.goto('/directories/academic-calendar-ay-2026-2027?record=2027-04-10');
  await expect(page).toHaveURL(/\/calendar\?event=2027-04-10(?:&month=\d{4}-\d{2})?$/);
  await page.goto('/admin/directories/academic-calendar-ay-2026-2027?record=2027-04-10');
  await expect(page).toHaveURL(/\/admin\/calendar$/);
});

test('admin calendar edits events from the shared calendar workspace', async ({ page, baseURL }) => {
  await signIn(page, baseURL!);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/admin/calendar?month=2027-04', { waitUntil: 'networkidle' });
  const heading = page.getByRole('heading', { name: 'Academic Calendar', exact: true });
  const header = page.locator('header').filter({ has: heading });
  const editCalendar = page.getByRole('button', { name: 'Edit Details', exact: true });
  await expect(heading).toHaveCount(1);
  await expect(header.getByText(/^\d+ events$/)).toBeVisible();
  await editCalendar.click();
  const settings = page.getByRole('dialog', { name: 'Edit Details', exact: true });
  await expect(settings.getByLabel('Academic Year')).not.toHaveValue('');
  await settings.getByRole('button', { name: 'Cancel', exact: true }).click();

  const title = 'Calendar workspace fixture ' + crypto.randomUUID();
  const day = page.locator('[data-calendar-day="2027-04-11"]');
  await day.click({ position: { x: 12, y: 12 } });
  await page.getByRole('button', { name: 'Add event', exact: true }).click();
  const add = page.getByRole('dialog', { name: 'Add event', exact: true });
  await expect(add.getByLabel('Start Date')).toHaveValue('2027-04-11');
  await add.getByLabel('Title', { exact: true }).fill(title);
  await expect(header.getByRole('status')).toHaveText('Unsaved changes');
  await add.getByRole('button', { name: 'Add event', exact: true }).click();
  await expect(add).toBeHidden();

  await day.click({ position: { x: 12, y: 12 } });
  await page.getByRole('button', { name: title + ' Undergraduate', exact: true }).click();
  await page.getByRole('button', { name: 'Edit event', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Edit event', exact: true });
  await expect(edit.getByLabel('Title', { exact: true })).toHaveValue(title);
  await edit.getByLabel('Title', { exact: true }).fill(title + ' updated');
  await edit.getByRole('button', { name: 'Update event', exact: true }).click();
  await expect(edit).toBeHidden();

  await page.setViewportSize({ width: 375, height: 812 });
  await day.click({ position: { x: 12, y: 12 } });
  await page.getByRole('button', { name: title + ' updated Undergraduate', exact: true }).click();
  await page.getByRole('button', { name: 'Delete event', exact: true }).click();
  const deletion = page.getByRole('alertdialog', { name: 'Delete event?' });
  await expect(deletion).toContainText(title + ' updated');
  await deletion.getByRole('button', { name: 'Delete event', exact: true }).click();
  await expect(deletion).toBeHidden();
  await expect(header.getByRole('status')).toHaveText('Event deleted');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
