import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('desktop workspace and anchored details support keyboard focus restoration', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/calendar?month=2026-12');
  await expect(page.locator('[data-calendar-workspace-ready]')).toHaveAttribute('data-calendar-workspace-ready', 'true');
  const grid = page.getByRole('region', { name: 'December 2026 calendar' });
  const sidebar = page.getByRole('complementary', { name: 'Calendar sidebar' });
  await expect(sidebar).toBeVisible();
  const toolbar = page.getByRole('group', { name: 'Calendar controls' });
  await expect(toolbar.getByRole('button', { name: 'Search calendar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Calendar sidebar' })).toHaveCount(0);
  await expect(toolbar.getByRole('button', { name: /^Filters/ })).toBeHidden();
  expect((await toolbar.boundingBox())!.y).toBe((await sidebar.boundingBox())!.y);
  const toolbarBounds = (await toolbar.boundingBox())!;
  const todayBounds = (await toolbar.getByRole('button', { name: 'Today' }).boundingBox())!;
  const viewBounds = (await toolbar.getByRole('combobox', { name: 'Calendar view' }).boundingBox())!;
  const monthBounds = (await toolbar.getByRole('heading', { name: 'December 2026' }).boundingBox())!;
  expect(todayBounds.x - toolbarBounds.x).toBeLessThan(20);
  expect(monthBounds.x).toBeGreaterThan(todayBounds.x + todayBounds.width);
  expect(toolbarBounds.x + toolbarBounds.width - viewBounds.x - viewBounds.width).toBeLessThanOrEqual(20);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(901);

  const trigger = grid.getByRole('button', { name: /View details for Christmas Day/ });
  await trigger.focus();
  await trigger.press('Enter');
  const details = page.getByRole('dialog', { name: /^Christmas Day/ });
  await expect(details).toBeVisible();
  const rect = (await details.boundingBox())!;
  expect(rect.x).toBeGreaterThanOrEqual(0);
  expect(rect.x + rect.width).toBeLessThanOrEqual(1440);
  expect(rect.y + rect.height).toBeLessThanOrEqual(900);
  await expect(details.getByRole('link', { name: 'Official calendar source' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(details).toBeHidden();
  await expect(trigger).toBeFocused();

  const mini = page.getByRole('region', { name: 'Mini-calendar' });
  await mini.getByRole('button', { name: 'Next month in mini-calendar' }).click();
  const january = page.getByRole('region', { name: 'January 2027 calendar' });
  await expect(january).toBeVisible();
  await mini.getByRole('button', { name: 'Friday, January 1, 2027' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(january.getByRole('button', { name: 'Friday, January 1, 2027', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('mobile uses the same grid with swipe navigation and modal event details', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true });
  try {
    await page.goto('/calendar?month=2026-12');
    await expect(page.locator('[data-calendar-workspace-ready]')).toHaveAttribute('data-calendar-workspace-ready', 'true');
    const december = page.getByRole('region', { name: 'December 2026 calendar' });
    await expect(december).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Calendar sidebar' })).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

    const mobileControls = page.getByRole('group', { name: 'Calendar controls' });
    await mobileControls.getByRole('button', { name: 'December 2026', exact: true }).tap();
    const strip = page.getByRole('group', { name: 'Jump to month' });
    await strip.getByRole('button', { name: 'January 2027', exact: true }).tap();
    await expect(page.getByRole('region', { name: 'January 2027 calendar' })).toBeVisible();
    await strip.getByRole('button', { name: 'December 2026', exact: true }).tap();
    await mobileControls.getByRole('button', { name: 'December 2026', exact: true }).tap();
    await expect(december).toBeVisible();

    const overflow = december.getByRole('button', { name: /more event.*Thursday, December 3, 2026/ });
    await overflow.tap();
    const crowdedDay = page.getByRole('dialog', { name: 'Thursday, December 3, 2026' });
    await expect(crowdedDay.getByRole('button', { name: /International Day/ })).toBeVisible();
    await expect(crowdedDay.getByRole('button', { name: /University Foundation Week/ })).toBeVisible();
    await expect(crowdedDay.getByRole('button', { name: /18-Day Campaign/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(overflow).toBeFocused();

    const day = december.getByRole('button', { name: 'Friday, December 25, 2026', exact: true });
    await day.tap({ position: { x: 20, y: 12 } });
    const summary = page.getByRole('dialog', { name: 'Friday, December 25, 2026' });
    await expect(summary).toBeVisible();
    expect(Math.round((await summary.boundingBox())!.width)).toBe(320);
    await expect(summary.getByRole('button', { name: 'Suggest an edit', exact: true })).toBeVisible();
    await summary.getByRole('button', { name: /Christmas Day/ }).tap();
    const details = page.getByRole('dialog', { name: /^Christmas Day/ });
    await expect(details).toBeVisible();
    await expect(details.getByRole('link', { name: 'Official calendar source' })).toHaveCount(0);
    await details.getByRole('button', { name: 'Back to events' }).tap();
    await summary.getByRole('button', { name: 'Close calendar details' }).tap();
    await expect(summary).toBeHidden();
    await expect(day).toBeFocused();

    await page.getByRole('button', { name: /^Filters/ }).tap();
    const filters = page.getByRole('dialog', { name: 'Calendar filters' });
    await expect(filters).toBeVisible();
    await filters.getByRole('button', { name: 'Holiday', exact: true }).tap();
    await page.keyboard.press('Escape');
    await expect(filters).toBeHidden();

    const client = await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 244, y: 378 }] });
    for (const x of [218, 190, 158, 120, 83]) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 378 }] });
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.getByRole('region', { name: 'January 2027 calendar' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Filters 2 active' })).toBeVisible();
    await mobileControls.getByRole('button', { name: 'January 2027', exact: true }).tap();
    await strip.getByRole('button', { name: 'December 2026', exact: true }).tap();
    await expect(december).toBeVisible();
  } finally {
    await page.close();
  }
});

test('schedule shares month, search, filters, and event details after switching views', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/calendar?month=2026-12');
  await expect(page.locator('[data-calendar-workspace-ready]')).toHaveAttribute('data-calendar-workspace-ready', 'true');
  const view = page.getByRole('combobox', { name: 'Calendar view' });
  await expect(view).toContainText('Month');
  await view.click();
  await page.getByRole('option', { name: 'Schedule', exact: true }).click();
  const schedule = page.getByRole('region', { name: 'December 2026 schedule' });
  await expect(schedule.getByRole('button', { name: /Christmas Break/ })).toHaveCount(1);
  const holiday = schedule.getByRole('button', { name: /Christmas Day/ });
  await holiday.click();
  await expect(page.getByRole('dialog', { name: /^Christmas Day/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(holiday).toBeFocused();

  await page.getByRole('button', { name: 'Search calendar', exact: true }).click();
  const search = page.getByRole('combobox', { name: 'Search academic calendar events' });
  await search.fill('noacademiccalendarresults');
  await expect(schedule.getByText('No matching events in December 2026.')).toBeVisible();
  await page.getByRole('button', { name: 'Back to calendar controls', exact: true }).click();
  await view.click();
  await page.getByRole('option', { name: 'Month', exact: true }).click();
  await expect(page.getByText('No matching events in December 2026.')).toBeVisible();
  await page.getByRole('button', { name: 'Search calendar, search active', exact: true }).click();
  await page.getByRole('button', { name: 'Clear calendar search' }).click();
  await expect(page.getByText('No matching events in December 2026.')).toBeHidden();
  await page.getByRole('button', { name: 'Back to calendar controls', exact: true }).click();
  await page.getByRole('button', { name: 'Next month', exact: true }).click();
  await view.click();
  await page.getByRole('option', { name: 'Schedule', exact: true }).click();
  await expect(page.getByRole('region', { name: 'January 2027 schedule' })).toBeVisible();
});

test('month workspace stays within the viewport across widths, heights and themes', async ({ page }) => {
  const sizes = [[320, 700], [375, 812], [390, 844], [430, 932], [768, 1024], [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [390, 550], [740, 390]];
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  await page.goto('/calendar?month=2026-08');
  await expect(page.locator('[data-calendar-workspace-ready]')).toHaveAttribute('data-calendar-workspace-ready', 'true');
  const grid = page.getByRole('region', { name: 'August 2026 calendar' });
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width: width!, height: height! });
    await expect.poll(async () => { const rect = (await grid.boundingBox())!; return rect.y + rect.height; }).toBeLessThanOrEqual(height! + 1);
    const box = (await grid.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(width! < 768 ? width! - 1 : width! - 257);
    expect(box.y + box.height).toBeLessThanOrEqual(height! + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width!);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height! + 1);
    await expect(grid.locator('.calendar-weeks > div')).toHaveCount(6);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  const firstDate = grid.getByRole('button', { name: 'Saturday, August 1, 2026', exact: true });
  await firstDate.focus();
  await firstDate.press('ArrowRight');
  await expect(grid.getByRole('button', { name: 'Sunday, August 2, 2026', exact: true })).toBeFocused();
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(theme === 'dark');
    const results = await new AxeBuilder({ page }).include('main')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: /^Filters/ }).click();
  const filterSheet = page.getByRole('dialog', { name: 'Calendar filters' });
  await expect(filterSheet).toBeVisible();
  const sheetResults = await new AxeBuilder({ page }).include('[role="dialog"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(sheetResults.violations).toEqual([]);
});
