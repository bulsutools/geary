import { expect, test } from '@playwright/test';

test('map data credit appears on desktop and can be dismissed from the mobile sheet', async ({ page }) => {
  const osmRequests: string[] = [];
  page.on('request', (request) => {
    const { hostname } = new URL(request.url());
    if (/(^|\.)(openstreetmap\.org|osmfoundation\.org)$/.test(hostname)) {
      osmRequests.push(request.url());
    }
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/map');

  const attribution = page.getByRole('link', { name: '© OpenStreetMap contributors' });
  const bar = page.getByRole('group', { name: 'Map attribution' });
  await expect(attribution).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
  await expect(attribution).toHaveCSS('text-decoration-line', 'none');
  const directory = bar.getByRole('link', { name: 'Directory by Geary' });
  await expect(directory).toHaveCSS('text-decoration-line', 'none');
  await expect(directory.locator('img')).toHaveAttribute('src', '/favicon.svg');
  await expect(attribution).toBeInViewport({ ratio: 0.98 });
  await attribution.click({ trial: true });

  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/map');
  const box = await bar.boundingBox();
  expect(box).toMatchObject({ x: 12, width: 296 });
  await expect(attribution).toBeInViewport({ ratio: 0.98 });
  await attribution.click({ trial: true });

  await bar.getByRole('button', { name: 'Hide map attribution' }).click();
  await expect(bar).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Expand building locations sheet' })).toBeFocused();
  await page.reload();
  await expect(attribution).toBeInViewport({ ratio: 0.98 });
  await page.goto('/map?building=pimentel-hall');
  await expect(page.getByRole('heading', { name: 'Pimentel Hall' })).toBeVisible();
  expect(osmRequests).toEqual([]);
});
