import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const width of [390, 1280]) {
  test(`office and map integration supports keyboard navigation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/directories/bulsu-offices?record=main-campus-office-of-the-university-registrar&q=unmatched');
    const heading = page.getByRole('heading', { name: 'Office of the University Registrar' });
    await expect(heading).toBeFocused();
    const officeTrigger = page.getByRole('button', { name: /Office of the University Registrar/ });
    await expect(page.getByRole('link', { name: 'View on campus map' })).toHaveCount(0);
    await officeTrigger.focus();
    await page.keyboard.press('Enter');
    const officeDialog = page.getByRole('dialog', { name: 'Office of the University Registrar' });
    await expect(officeDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(officeTrigger).toBeFocused();
    await officeTrigger.click();
    await expect(officeDialog.getByRole('link', { name: 'Student ID Replacement' })).toBeVisible();
    await expect(officeDialog.locator('a[href^="/documents/"]')).toHaveCount(12);
    const directions = officeDialog.getByRole('link', { name: 'View on campus map' });
    await directions.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/building=flores-hall&location=registrar/);
    await expect(page.getByRole('link', { name: 'Transcript of Records (TOR)' })).toHaveCount(0);
    const locationTrigger = page.getByRole('button', { name: /Office of the University Registrar/ });
    await locationTrigger.click();
    const locationDialog = page.getByRole('dialog', { name: 'Office of the University Registrar' });
    await expect(locationDialog.getByRole('link', { name: 'Transcript of Records (TOR)' })).toBeVisible();
    await expect(locationDialog.getByRole('link', { name: 'View office details' })).toBeVisible();
    await expect(locationDialog.locator('a[href^="/documents/"]')).toHaveCount(12);
    const accessibility = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(accessibility.violations).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(locationTrigger).toBeFocused();
  });
}

test('invalid directory IDs fall back and calendar agenda links resolve to the relevant procedure', async ({ page }) => {
  await page.goto('/directories/bulsu-offices?record=missing');
  await expect(page.getByRole('link', { name: 'View all entries' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Office of the University Registrar/ })).toBeVisible();

  await page.goto('/calendar?month=2027-04&event=2027-04-10');
  await expect(page.getByRole('link', { name: 'How to file a class petition' })).toHaveCount(0);
  await page.getByRole('button', { name: /View details for .*petition/i }).filter({ visible: true }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const procedure = dialog.getByRole('link', { name: 'How to file a class petition' });
  await expect(procedure).toHaveAttribute('href', '/guides/academic-load-prerequisites-and-residency#file-a-class-petition');
  await procedure.click();
  await expect(page.getByRole('heading', { name: 'File a class petition' })).toBeVisible();
});

test('document issuing offices keep directions without a directory link', async ({ page }) => {
  await page.goto('/documents/transcript-of-records');
  const issuingOffice = page.getByRole('region', { name: 'Issuing Office' });
  await expect(issuingOffice.getByRole('link', { name: 'Office of the University Registrar' })).toHaveAttribute('href', /\/map\?building=flores-hall&location=registrar/);
  await expect(page.getByRole('link', { name: 'View office details' })).toHaveCount(0);
});

test('manage a relationship from its source editor and see it on the public guide', async ({ page, baseURL }) => {
  const { ADMIN_SESSION_COOKIE, createSessionToken } = await import('../../src/lib/server/auth');
  const githubLogin = (process.env.ADMIN_GITHUB_USERNAMES ?? 'ci-admin').split(',')[0]!.trim().replace(/^@/, '').toLowerCase();
  const token = await createSessionToken(
    { githubLogin, role: 'admin' }, process.env.SESSION_SECRET ?? 'pw-security-test-secret-0123456789',
  );
  await page.context().addCookies([{ name: ADMIN_SESSION_COOKIE, value: token, url: baseURL! }]);
  const slug = 'academic-load-prerequisites-and-residency';
  await page.goto('/admin/articles/' + slug);
  await page.getByRole('link', { name: 'Cross-Feature Relationships' }).click();
  await page.getByLabel('Relationship type').selectOption('guide-document');
  await page.getByLabel('Search Document resources').fill('Transcript');
  await page.getByRole('combobox', { name: 'Destination', exact: true }).selectOption('transcript-of-records');
  await page.getByLabel('Public label (optional)').fill('Read the TOR requirements');
  await page.getByRole('button', { name: 'Save relationship' }).click();
  await expect(page.getByText('Relationship changes saved.')).toBeVisible();
  await page.goto('/guides/' + slug);
  await expect(page.getByRole('link', { name: 'Read the TOR requirements' })).toHaveAttribute('href', '/documents/transcript-of-records');

  const impact = await page.request.get('/admin/integrations/impact?domain=document&id=transcript-of-records');
  expect(impact.ok()).toBe(true);
  expect(await impact.json()).toMatchObject({ affected: expect.arrayContaining([
    expect.objectContaining({ name: 'Academic Load, Prerequisites, and Residency', domain: 'Student Guide' }),
  ]) });
  await page.goto('/admin/integrations?domain=guide&id=' + slug);
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByText('Relationship changes saved.')).toBeVisible();
  await page.goto('/guides/' + slug);
  await expect(page.getByRole('link', { name: 'Read the TOR requirements' })).toHaveCount(0);
});
