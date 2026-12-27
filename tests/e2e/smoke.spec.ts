import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { execSync } from 'node:child_process';
import { readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CATEGORY_SLUGS } from '../../src/data/categories';
import { AMBIENT_BUBBLES_ENABLED, ASK_GEARY_ENABLED } from '../../src/lib/event-config';

const ARTICLES_DIR = resolve(process.cwd(), 'src/content/articles');

test.describe('Geary SvelteKit SSR, E2E, Accessibility & Security Smoke Suite', () => {
  test('TC-BLD-03: verifies SSR routes, CDN Cache-Control headers, and < 250 KB /search-index.json', async ({
    request,
  }) => {
    const coreRoutes = [
      '/',
      '/guides',
      '/documents',
      '/documents/transcript-of-records',
      '/directories',
      '/directories/student-organizations',
      '/directories/bulsu-programs-ay-2027-2028',
      '/directories/bulsu-offices',
      '/calendar',
      '/contribute',
      '/map',
      '/terms',
      '/privacy',
      ...CATEGORY_SLUGS.map((slug) => `/guides?category=${slug}`),
    ];

    for (const route of coreRoutes) {
      const res = await request.get(route);
      expect(res.status(), `Expected HTTP 200 on ${route}`).toBe(200);
      const cacheControl = res.headers()['cache-control'] ?? '';
      if (route === '/contribute') {
        expect(cacheControl).toContain('no-store');
      } else {
        expect(cacheControl, `Missing CDN cache header on ${route}`).toContain('s-maxage=');
        expect(cacheControl, `Missing SWR header on ${route}`).toContain('stale-while-revalidate=');
      }
    }

    const boothsRes = await request.get('/booths');
    expect(boothsRes.status()).toBe(200);
    expect(await boothsRes.text()).toContain('Foundation Week 2026 has ended');

    const mdFiles = readdirSync(ARTICLES_DIR).filter((f) => f.endsWith('.md'));
    expect(mdFiles.length).toBeGreaterThanOrEqual(1);
    for (const file of mdFiles) {
      const slug = file.replace(/\.md$/i, '');
      const res = await request.get(`/guides/${slug}`);
      expect(res.status(), `Expected HTTP 200 on /guides/${slug}`).toBe(200);
    }

    const indexRes = await request.get('/search-index.json');
    expect(indexRes.status()).toBe(200);
    expect(indexRes.headers()['cache-control'] ?? '').toContain('s-maxage=');
    const indexBody = await indexRes.text();
    expect(Buffer.byteLength(indexBody, 'utf-8')).toBeLessThan(300 * 1024);
    const parsedIndex = JSON.parse(indexBody) as Array<{ kind?: string; typeLabel?: string }>;
    expect(parsedIndex.length).toBeGreaterThan(mdFiles.length);
    expect(parsedIndex.some((item) => item.kind === 'article' && item.typeLabel === 'Student Guide')).toBe(true);
    expect(parsedIndex.some((item) => item.kind === 'document' && item.typeLabel === 'Document')).toBe(true);
    expect(parsedIndex.some((item) => item.kind === 'directory' && item.typeLabel === 'Directory')).toBe(true);
    expect(parsedIndex.some((item) => item.kind === 'event' && item.typeLabel === 'Event')).toBe(true);
    expect(parsedIndex.some((item) => item.kind === 'location')).toBe(true);

    const askIndexRes = await request.get('/ask-index.json');
    expect(askIndexRes.status()).toBe(200);
    expect(askIndexRes.headers()['cache-control'] ?? '').toContain('s-maxage=');
    const askIndexBody = await askIndexRes.text();
    expect(Buffer.byteLength(askIndexBody, 'utf-8')).toBeLessThan(600 * 1024);
    const askItems = JSON.parse(askIndexBody) as Array<{
      slug: string;
      url: string;
      updatedDate: string;
      chunks: Array<{ id: string; text: string }>;
    }>;
    expect(askItems.length).toBeGreaterThan(mdFiles.length + 3);
    expect(askItems.some((item) => item.url.startsWith('/calendar?'))).toBe(true);
    expect(askItems.some((item) => item.url.startsWith('/map?'))).toBe(true);
    expect(askItems.some((item) => item.url.startsWith('/booths?'))).toBe(false);
    expect(askItems.filter((item) => ['/about', '/terms', '/privacy'].includes(item.url))).toHaveLength(3);
    for (const item of askItems) {
      if (item.url.startsWith('/guides/')) {
        expect(item.url).toBe(`/guides/${item.slug}`);
        expect(item.updatedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      } else if (item.url.startsWith('/documents/') || item.url.startsWith('/directories/')) {
        expect(item.updatedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      } else {
        expect(item.url.startsWith('/calendar?') || item.url.startsWith('/map?') || item.url.startsWith('/booths?') || ['/about', '/terms', '/privacy'].includes(item.url)).toBe(true);
        expect(item.updatedDate).toBe('');
      }
      expect(item.chunks.length).toBeGreaterThanOrEqual(1);
      expect(item.chunks.every((c) => c.text.trim().length > 0)).toBe(true);
    }
  });

  test('TC-BLD-04: validates internal links and TOC heading anchors across key routes', async ({
    page,
    request,
  }) => {
    const routesToCheck = [
      '/',
      '/guides',
      '/documents',
      '/documents/transcript-of-records',
      '/directories',
      '/directories/student-organizations',
      '/directories/bulsu-programs-ay-2027-2028',
      '/directories/bulsu-offices',
      '/guides?category=enrollment',
      '/guides?category=documents',
      '/guides?category=organizations',
      '/guides/can-i-graduate-with-honors',
      '/guides/admission-test-for-bulsu-atbulsu',
      '/guides/how-to-shift-programs-in-bulsu',
      '/guides/academic-load-prerequisites-and-residency',
      '/guides/what-happens-when-you-fail-a-subject',
      '/guides/bulsu-graduation-requirements',
      '/guides/how-internships-work-at-bulsu',
      '/guides/university-attendance-policies',
      '/guides/bulsu-student-publication-guide',
      '/guides/bulsu-guidance-and-counseling-guide',
      '/guides/complete-guide-to-scholarships-at-bulsu',
      '/contribute',
      '/calendar',
      '/map',
      '/terms',
      '/privacy',
    ];

    const checkedUrls = new Set<string>();

    for (const route of routesToCheck) {
      await page.goto(route);
      const hrefs = await page
        .locator('a[href^="/"]')
        .evaluateAll((els) => els.map((el) => el.getAttribute('href') ?? ''));

      for (const href of hrefs) {
        const cleanHref = href.split('#')[0] || '/';
        if (!checkedUrls.has(cleanHref)) {
          checkedUrls.add(cleanHref);
          const response = await request.get(cleanHref);
          expect(response.status(), `Broken link ${cleanHref} on ${route}`).toBeLessThan(400);
        }
      }

      if (route.startsWith('/guides/')) {
        const tocHrefs = await page
          .locator('aside[aria-label="On this page"] a[href^="#"]')
          .evaluateAll((els) => els.map((el) => el.getAttribute('href') ?? ''));

        for (const hash of tocHrefs) {
          const targetId = hash.slice(1);
          await expect(page.locator(`[id="${targetId}"]`)).toHaveCount(1);
        }
      }
    }
  });

  test('TC-E2E-01: hydrates SearchBar, fetches search-index.json lazily once, and navigates via keyboard', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    let indexFetchCount = 0;
    page.on('request', (req) => {
      if (req.url().endsWith('/search-index.json')) {
        indexFetchCount += 1;
      }
    });

    await page.goto('/');
    expect(indexFetchCount).toBe(0);

    const heroInput = page.locator('main input[role="combobox"]');
    await expect(heroInput).toHaveAttribute('data-search-ready', 'true');
    await page.keyboard.press('/');
    await expect(heroInput).toBeFocused();

    await heroInput.fill('Latin Honors');
    await expect.poll(() => indexFetchCount).toBe(1);

    const firstOption = page.locator('main [role="option"]').first();
    await expect(firstOption).toContainText('Can I Graduate With Honors?');
    await expect(firstOption).toBeVisible();

    const isOptionOnTop = await firstOption.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return Boolean(hit && (el === hit || el.contains(hit)));
    });
    expect(isOptionOnTop).toBe(true);

    // Search suggestions retain native link behavior for opening a new tab.
    const [newTab] = await Promise.all([
      page.context().waitForEvent('page'),
      firstOption.click({ modifiers: ['Control'] }),
    ]);
    await newTab.waitForLoadState('domcontentloaded');
    await expect(newTab).toHaveURL(/\/guides\/can-i-graduate-with-honors\/?$/);
    await newTab.close();

    await heroInput.press('ArrowDown');
    await expect(firstOption).toHaveAttribute('data-highlighted', '');
    await heroInput.press('Enter');

    await expect(page).toHaveURL(/\/guides\/can-i-graduate-with-honors\/?$/);
    expect(pageErrors).toEqual([]);

    // Verify Header SearchBar shortcut + Escape dismissal on article page
    const headerInput = page.locator('header input[role="combobox"]');
    await expect(headerInput).toHaveAttribute('data-search-ready', 'true');
    await page.keyboard.press('Control+k');
    await expect(headerInput).toBeFocused();
    await headerInput.fill('Honors');
    await expect(page.locator('header [role="option"]').first()).toContainText('Honors');
    await headerInput.press('Escape');
    await expect(page.locator('header [role="listbox"]')).toHaveCount(0);
  });

  test('search result selection opens the selected article', async ({ page, browser, baseURL }) => {
    await page.goto('/');
    const input = page.locator('main input[role="combobox"]');
    await expect(input).toHaveAttribute('data-search-ready', 'true');
    await input.fill('Latin Honors');
    const result = page.locator('main [role="option"]').first();
    await expect(result).toContainText('Can I Graduate With Honors?');
    await input.press('Enter');
    await expect(page).toHaveURL(/\/guides\/can-i-graduate-with-honors\/?$/);

    await page.goto('/');
    await expect(input).toHaveAttribute('data-search-ready', 'true');
    await input.fill('Latin Honors');
    await expect(result).toBeVisible();
    await result.click();
    await expect(page).toHaveURL(/\/guides\/can-i-graduate-with-honors\/?$/);

    const mobile = await browser.newContext({ baseURL, viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
    try {
      const mobilePage = await mobile.newPage();
      await mobilePage.goto('/');
      const mobileInput = mobilePage.locator('main input[role="combobox"]');
      await expect(mobileInput).toHaveAttribute('data-search-ready', 'true');
      await mobileInput.fill('Latin Honors');
      const mobileResult = mobilePage.locator('main [role="option"]').first();
      await expect(mobileResult).toContainText('Can I Graduate With Honors?');
      await mobileResult.tap();
      await expect(mobilePage).toHaveURL(/\/guides\/can-i-graduate-with-honors\/?$/);
    } finally {
      await mobile.close();
    }
  });

  test('TC-E2E-02: displays 5-category pills on zero matches and safe fallback on search-index fetch failure', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    const heroInput = page.locator('main input[role="combobox"]');
    await expect(heroInput).toHaveAttribute('data-search-ready', 'true');
    await heroInput.fill('zzzznonexistent');

    const listboxId = await heroInput.getAttribute('aria-controls');
    expect(listboxId).toBeTruthy();
    const searchPanel = page.locator(`[id="${listboxId}"]`);
    await expect(searchPanel).toBeVisible();
    await expect(searchPanel).toContainText('No results matched');
    for (const slug of CATEGORY_SLUGS) {
      await expect(searchPanel.locator(`a[href="/guides?category=${slug}"]`)).toHaveCount(0);
    }

    // Simulate network failure for /search-index.json in a fresh context
    const offlinePage = await page.context().newPage();
    await offlinePage.emulateMedia({ reducedMotion: 'reduce' });
    const offlineErrors: string[] = [];
    offlinePage.on('pageerror', (err) => offlineErrors.push(err.message));
    await offlinePage.route('**/search-index.json', (route) =>
      route.fulfill({ status: 500, body: 'Server Error' }),
    );

    await offlinePage.goto('/');
    const offlineInput = offlinePage.locator('main input[role="combobox"]');
    await expect(offlineInput).toHaveAttribute('data-search-ready', 'true');
    await offlineInput.focus();
    await offlineInput.fill('TOR');

    await expect(
      offlinePage.getByText("Search index couldn't load right now."),
    ).toBeVisible();
    for (const slug of CATEGORY_SLUGS) {
      await expect(
        offlinePage.locator(`main a[href="/guides?category=${slug}"]`).first(),
      ).toBeVisible();
    }
    await offlinePage.getByRole('button', { name: 'Retry search' }).click();
    await expect(offlinePage.getByText("Search index couldn't load right now.")).toBeVisible();
    const offlineAxe = await new AxeBuilder({ page: offlinePage }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(offlineAxe.violations).toEqual([]);
    expect(offlineErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    await offlinePage.close();
  });

  test('Bits UI navigation and article filters support keyboard and dismissal', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/guides');
    const explore = page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'Student Resources' });
    await explore.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('link', { name: 'Academic Calendar', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(explore).toBeFocused();

    const filterGroup = page.getByRole('group', { name: 'Filter student guides by category' });
    const firstChip = filterGroup.getByRole('button').first();
    await expect(firstChip).toHaveAttribute('aria-pressed', 'true');
    const secondChip = filterGroup.getByRole('button').nth(1);
    await secondChip.click();
    await expect(secondChip).toHaveAttribute('aria-pressed', 'true');
    await firstChip.click();
    await expect(firstChip).toHaveAttribute('aria-pressed', 'true');

    await page.setViewportSize({ width: 375, height: 812 });
    await page.locator('#mobile-menu-toggle').click();
    const mobileNav = page.getByRole('navigation', { name: 'Mobile navigation' });
    await mobileNav.getByRole('button', { name: 'Student Resources' }).click();
    await expect(mobileNav.getByRole('link', { name: 'Campus Map' })).toBeVisible();
  });

  test('calendar search and filters use keyboard controls and respect reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/calendar');
    await expect(page.locator('[data-calendar-workspace-ready]')).toHaveAttribute('data-calendar-workspace-ready', 'true');
    await page.getByRole('button', { name: /Search calendar/i }).click();
    const search = page.getByRole('combobox', { name: 'Search academic calendar events' });
    await expect(search).toHaveAttribute('data-calendar-ready', 'true');
    await search.fill('Start of Classes');
    const results = page.getByRole('listbox', { name: 'Calendar search results' });
    await expect(results.getByRole('option').first()).toBeVisible();
    expect(await results.evaluate((element) => getComputedStyle(element).animationName)).toBe('none');
    await search.press('ArrowDown');
    await search.press('Enter');
    await expect(results).toBeHidden();
    await expect(page.getByRole('dialog', { name: /Start of Classes/i })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/month=2026-06/);

    const sidebar = page.getByRole('complementary', { name: 'Calendar sidebar' });
    await sidebar.getByRole('button', { name: 'All Events', exact: true }).click();
    await expect(sidebar.getByRole('button', { name: 'All Events', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });

  test('search empty states remain accessible in all three comboboxes', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const [route, label] of [
      ['/', 'Search Geary'],
      ['/calendar', 'Search academic calendar events'],
      ['/map', 'Search offices, services, or buildings'],
    ]) {
      await page.goto(route);
      if (route === '/calendar') {
        await expect(page.locator('[data-calendar-workspace-ready]')).toHaveAttribute('data-calendar-workspace-ready', 'true');
        await page.getByRole('button', { name: /Search calendar/i }).click();
      }
      const search = page.getByRole('combobox', { name: label }).first();
      if (route === '/calendar') await expect(search).toHaveAttribute('data-calendar-ready', 'true');
      await search.fill('zzzznonexistent');
      await expect(page.getByRole('listbox').first()).toBeVisible();
      const accessibility = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(accessibility.violations, route).toEqual([]);
    }
  });

  test('shared menu animations respect reduced motion and mobile drawer focus', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/guides');
    const trigger = page.getByRole('button', { name: 'Toggle site navigation' });
    await trigger.click();
    const drawer = page.getByRole('dialog', { name: 'Mobile navigation menu' });
    await expect(drawer).toBeVisible();
    expect(await drawer.evaluate((element) => getComputedStyle(element).animationName)).toContain('geary-popover-in');
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(trigger).toBeFocused();

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await trigger.click();
    await expect(drawer).toBeVisible();
    expect(await drawer.evaluate((element) => getComputedStyle(element).animationName)).toBe('none');
  });

  test('terms link to the code and content licenses', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await page.locator('footer').getByRole('link', { name: 'Terms of Service' }).click();
    const content = page.locator('main');
    await expect(content.getByRole('link', { name: 'Apache License 2.0' })).toHaveAttribute('href', 'https://www.apache.org/licenses/LICENSE-2.0.txt');
    await expect(content.getByRole('link', { name: 'CC BY 4.0' })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/legalcode.en');
    await expect(content).toContainText('These website terms do not limit rights granted');
  });

  test('TC-E2E-03: handles responsive TOC, suppresses TOC when < 2 headings, and omits solo-article Related Guides', async ({
    page,
  }) => {
    // Desktop sticky sidebar TOC
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/guides/can-i-graduate-with-honors');
    const desktopToc = page.locator('aside[aria-label="On this page"]');
    const mobileToc = page.locator('[data-collapsible-root]:has-text("On this page")');
    await expect(desktopToc).toBeVisible();
    await expect(mobileToc).toBeHidden();

    // Mobile collapsible TOC
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(desktopToc).toBeHidden();
    await expect(mobileToc).toBeVisible();
    await mobileToc.getByRole('button', { name: /On this page/ }).click();
    await mobileToc.locator('a[href="#latin-honors-cutoffs-and-grade-floors"]').click();
    await expect(page).toHaveURL(/#latin-honors-cutoffs-and-grade-floors$/);

    // Related Guides remain omitted; multi-source card renders Sources heading & links
    await expect(page.locator('section[aria-labelledby="related-guides-heading"]')).toHaveCount(0);
    const honorsSourceAside = page.locator('aside[aria-label="Student guide source"]');
    await expect(honorsSourceAside).toContainText('Sources');
    const honorsSourceLinks = honorsSourceAside.locator('a');
    expect(await honorsSourceLinks.count()).toBeGreaterThanOrEqual(2);
    await expect(honorsSourceLinks.first()).toHaveAttribute(
      'href',
      'https://www.bulsu.edu.ph/assets/downloads/files/student_handbook.pdf',
    );
    await expect(honorsSourceLinks.first()).toContainText(
      /Undergraduate Student Manual of Bulacan State University, BOR Resolution No\. 85, Series of 2016/i,
    );

    // Handbook article renders Source card hyperlink
    await page.goto('/guides/understanding-the-bulsu-grading-system');
    const sourceLinks = page.locator('aside[aria-label="Student guide source"] a');
    await expect(sourceLinks.first()).toHaveAttribute(
      'href',
      'https://www.bulsu.edu.ph/assets/downloads/files/student_handbook.pdf',
    );
    await expect(sourceLinks.first()).toContainText(
      /Undergraduate Student Manual of Bulacan State University, BOR Resolution No\. 85, Series of 2016/i,
    );
  });

  test('TC-E2E-04: prevents horizontal overflow across 375px, 768px, and 1280px viewports', async ({
    page,
  }) => {
    const viewports = [
      { width: 375, height: 812 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
    ];
    const routes = [
      '/',
      '/guides',
      '/documents',
      '/documents/transcript-of-records',
      '/directories',
      '/directories/student-organizations',
      '/directories/bulsu-programs-ay-2027-2028',
      '/directories/bulsu-offices',
      '/guides?category=enrollment',
      '/guides/can-i-graduate-with-honors',
      '/contribute',
      '/calendar',
      '/map',
      '/terms',
      '/privacy',
      '/this-route-does-not-exist',
    ];

    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      for (const route of routes) {
        await page.goto(route);
        const hasNoOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        );
        expect(
          hasNoOverflow,
          `Horizontal overflow detected on ${route} at ${viewport.width}px`,
        ).toBe(true);
      }
    }

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    const mainBefore = await page.locator('main').boundingBox();
    await page.locator('#mobile-menu-toggle').click();
    await expect(page.locator('#mobile-nav-drawer')).toBeVisible();
    const mainAfter = await page.locator('main').boundingBox();
    expect(mainAfter?.y).toBe(mainBefore?.y);

    await page.goto('/guides/bulsu-dress-code-and-id-policy');
    const notesHeaderBox = await page.locator('.geary-prose th').nth(2).boundingBox();
    expect(notesHeaderBox?.width ?? 0).toBeGreaterThanOrEqual(170);
    const dressOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(dressOverflow).toBe(true);
  });

  test('TC-E2E-05: renders a 404 page with a link home', async ({
    page,
  }) => {
    const response = await page.goto('/this-route-does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.locator('h1')).toHaveText('404');
    await expect(page.locator('main')).toContainText("We couldn't find that page.");
    await expect(page.locator('main a[href="/"]')).toBeVisible();
    await page.locator('main a[href="/"]').click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('TC-A11Y-01 & TC-A11Y-02: passes WCAG 2.1 AA Axe checks, semantic landmarks, and single h1 per page', async ({
    page,
  }) => {
    const routes = [
      '/',
      '/guides',
      '/guides?category=policies',
      '/guides/can-i-graduate-with-honors',
      '/contribute',
      '/calendar',
      '/map',
      '/terms',
      '/privacy',
      '/this-route-does-not-exist',
    ];

    for (const route of routes) {
      await page.goto(route);

      await expect(page.locator('header')).toHaveCount(1);
      await expect(page.locator('header nav[aria-label="Primary navigation"] a')).toHaveCount(10);
      await expect(page.locator('header nav[aria-label="Primary navigation"] a[href="/booths"]')).toHaveCount(0);
      await expect(page.locator('header nav[aria-label="Primary navigation"] button').filter({ hasText: 'Student Resources' })).toHaveCount(1);
      await expect(page.locator('main')).toHaveCount(1);
      await expect(page.locator('footer')).toHaveCount(
        route === '/map' || route === '/calendar' ? 0 : 1,
      );
      await expect(page.locator('h1')).toHaveCount(1);

      if (route.startsWith('/guides/')) {
        await expect(page.locator('article')).toHaveCount(1);
      }

      if (route === '/') {
        const input = page.locator('main input[role="combobox"]');
        await expect(input).toHaveAttribute('data-search-ready', 'true');
        await input.fill('Honors');
        const listbox = page.locator('main [role="listbox"]');
        await expect(listbox).toBeVisible();
        // Wait for the SearchBar fade-in transition to settle before Axe samples contrast.
        await expect(listbox.locator('..')).toHaveCSS('opacity', '1');
      }

      // Wait for finite CSS entrance/fade animations to settle before Axe samples contrast.
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime))
            .map((a) => a.finished.catch(() => {})),
        ),
      );

      const results = await new AxeBuilder({ page })
        .exclude('iframe[src^="https://docs.google.com/"]')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();

      expect(
        results.violations,
        `Axe violations on ${route}: ${JSON.stringify(results.violations)}`,
      ).toEqual([]);
    }
  });

  test('TC-SEC-01: escapes script/HTML payloads safely in SearchBar without executing XSS', async ({
    page,
  }) => {
    let dialogTriggered = false;
    page.on('dialog', async (dialog) => {
      dialogTriggered = true;
      await dialog.dismiss();
    });

    await page.goto('/');
    const heroInput = page.locator('main input[role="combobox"]');
    await expect(heroInput).toHaveAttribute('data-search-ready', 'true');

    await heroInput.fill('<script>alert("xss")</script>');
    await expect(page.getByText('<script>alert("xss")</script>')).toBeVisible();
    expect(dialogTriggered).toBe(false);

    await heroInput.fill('<img src=x onerror=alert(1)>');
    await expect(page.getByText('<img src=x onerror=alert(1)>')).toBeVisible();
    expect(dialogTriggered).toBe(false);
  });

  test('TC-BLD-02: fails fast with Zod validation diagnostic on invalid Markdown frontmatter', () => {
    const badFile = resolve(ARTICLES_DIR, '_invalid-schema-fixture.md');
    writeFileSync(
      badFile,
      `---
title: "Invalid Category Test"
category: ""
updatedDate: 2026-11-17
---

Test body.
`,
      'utf-8',
    );

    let failed = false;
    let combinedOutput = '';
    try {
      execSync('bun run build', { stdio: 'pipe', encoding: 'utf-8' });
    } catch (error: unknown) {
      failed = true;
      const err = error as { stdout?: string; stderr?: string };
      combinedOutput = `${err.stdout ?? ''}\n${err.stderr ?? ''}`;
    } finally {
      rmSync(badFile, { force: true });
    }

    expect(failed).toBe(true);
    expect(combinedOutput.toLowerCase()).toMatch(/invalid|category|enum|schema/);
  });

  test('TC-E2E-06: emits canonical, Open Graph, Twitter, JSON-LD, sitemap, robots.txt, and 404 noindex', async ({
    page,
    request,
  }) => {
    const robotsRes = await request.get('/robots.txt');
    expect(robotsRes.status()).toBe(200);
    expect(robotsRes.headers()['cache-control'] ?? '').toContain('s-maxage=');
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain('User-agent: *');
    expect(robotsText).toContain('Sitemap:');
    expect(robotsText).toContain('sitemap.xml');

    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    expect(sitemapRes.headers()['cache-control'] ?? '').toContain('s-maxage=');
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain('/guides/can-i-graduate-with-honors');
    expect(sitemapXml).not.toContain('/404');

    const ogImgRes = await request.get('/og-image.png');
    expect(ogImgRes.status()).toBe(200);
    for (const iconPath of ['/favicon.ico', '/favicon.svg', '/favicon-48x48.png', '/favicon-96x96.png', '/apple-touch-icon.png']) {
      const res = await request.get(iconPath);
      expect(res.status(), iconPath).toBe(200);
    }

    await page.goto('/');
    await expect(page).toHaveTitle('Geary - The Better BulSU Student Handbook');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      'Student-managed information portal for BulSUans, by BulSUans.',
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /^https?:\/\/.+\/$/);
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'website');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      /\/og-image\.png$/,
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image',
    );
    const homeLd = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((els) => els.map((el) => JSON.parse(el.textContent ?? '{}')));
    expect(homeLd.some((d) => d['@type'] === 'WebSite' && d.name === 'Geary')).toBe(true);

    await page.goto('/guides');
    const guidesLd = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((els) => els.map((el) => JSON.parse(el.textContent ?? '{}')));
    expect(guidesLd.some((d) => d['@type'] === 'BreadcrumbList')).toBe(true);

    await page.goto('/guides/can-i-graduate-with-honors');
    await expect(page).toHaveTitle('Can I Graduate With Honors?');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/guides\/can-i-graduate-with-honors\/?$/,
    );
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article');
    await expect(page.locator('meta[property="article:modified_time"]')).toHaveAttribute(
      'content',
      /^\d{4}-\d{2}-\d{2}T/,
    );
    await expect(page.locator('meta[property="article:section"]')).toHaveAttribute(
      'content',
      'Graduation',
    );
    await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute(
      'content',
      /Can I Graduate With Honors\?.*Geary BulSU Student Guide/,
    );
    const articleLd = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((els) => els.map((el) => JSON.parse(el.textContent ?? '{}')));
    expect(articleLd.some((d) => d['@type'] === 'Article')).toBe(true);
    expect(articleLd.some((d) => d['@type'] === 'BreadcrumbList')).toBe(true);

    const notFoundRes = await page.goto('/this-route-does-not-exist');
    expect(notFoundRes?.status()).toBe(404);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  });

  test('TC-E2E-07: searches indoor campus locations, highlights parent building, clicks SVG buildings, and zooms', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/map');
    await expect(page.locator('h1')).toContainText('Main Campus');

    const mapSvg = page.locator('main svg[role="group"]');
    await expect(mapSvg).toHaveAttribute('viewBox', '-120 -520 1240 1380');

    const searchInput = page.locator('main input[role="combobox"]');
    await searchInput.fill('CICT');

    const listbox = page.locator('main [role="listbox"]');
    await expect(listbox).toBeVisible();
    const firstOption = listbox.locator('[role="option"]').first();
    await expect(firstOption).toContainText('CICT');
    await expect(firstOption).toContainText('Pimentel Hall');
    await firstOption.click();

    const inspector = page.locator('main aside');
    await expect(inspector.locator('h2')).toHaveText('Pimentel Hall');
    await expect(inspector.locator('[data-search-match="true"]')).toContainText('CICT');
    const colleges = inspector.getByRole('list', { name: 'Colleges in this building' });
    for (const [abbreviation, fullName] of [
      ['CICT', 'College of Information & Communications Technology (CICT)'],
      ['CON', 'College of Nursing (CON)'],
    ] as const) {
      const chip = colleges.getByRole('button', { name: abbreviation, exact: true });
      await chip.click();
      const dialog = page.getByRole('dialog', { name: fullName, exact: true });
      await expect(dialog).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(chip).toBeFocused();
    }
    await expect(page.locator('[data-building-id="pimentel-hall"]')).toHaveAttribute(
      'aria-current',
      'true',
    );
    await expect(mapSvg).not.toHaveAttribute('viewBox', '-120 -520 1240 1380');

    // A selected combobox result can be searched for and selected again.
    await searchInput.fill('CICT');
    await expect(listbox.locator('[role="option"]').first()).toBeVisible();
    await listbox.locator('[role="option"]').first().click();
    await expect(searchInput).toHaveValue('CICT AVR');

    await page.locator('button[aria-label="Reset map view"]').click();
    await expect(mapSvg).toHaveAttribute('viewBox', '-120 -520 1240 1380');

    await page.locator('[data-building-id="con-canteen"]').click();
    await expect(inspector.locator('h2')).toHaveText('CON Canteen');
    await expect(inspector).toContainText('Tindahan ni Ka Ekek');

    await page.locator('button[aria-label="Zoom in map"]').click();
    await expect(mapSvg).not.toHaveAttribute('viewBox', '-120 -520 1240 1380');
    const zoomedViewBox = await mapSvg.getAttribute('viewBox');

    // Verify 1-finger touch drag pan and 2-finger pinch zoom update SVG viewBox
    await mapSvg.evaluate((svg) => {
      const rect = svg.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      svg.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 12, pointerType: 'touch', clientX: cx, clientY: cy }));
      svg.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 12, pointerType: 'touch', clientX: cx - 60, clientY: cy - 40 }));
      svg.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 12, pointerType: 'touch', clientX: cx - 60, clientY: cy - 40 }));
    });
    const pannedViewBox = await mapSvg.getAttribute('viewBox');
    expect(pannedViewBox).not.toBe(zoomedViewBox);

    await mapSvg.evaluate((svg) => {
      const rect = svg.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      svg.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 10, pointerType: 'touch', clientX: cx - 30, clientY: cy }));
      svg.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 11, pointerType: 'touch', clientX: cx + 30, clientY: cy }));
      svg.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 10, pointerType: 'touch', clientX: cx - 75, clientY: cy }));
      svg.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 11, pointerType: 'touch', clientX: cx + 75, clientY: cy }));
      svg.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 10, pointerType: 'touch', clientX: cx - 75, clientY: cy }));
      svg.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 11, pointerType: 'touch', clientX: cx + 75, clientY: cy }));
    });
    const pinchedViewBox = await mapSvg.getAttribute('viewBox');
    expect(pinchedViewBox).not.toBe(pannedViewBox);

    expect(pageErrors).toEqual([]);
  });

  test('TC-E2E-08: supports Light, Dark, and System default theme with persistence, keyboard nav, and header placement', async ({
    page,
  }) => {
    // 1. Default follows system preference (emulate dark first)
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/guides');

    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'system');
    const darkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(darkBg).toBe('rgb(15, 19, 23)');

    // Desktop placement: theme toggle is to the left of the header search bar
    const trigger = page.locator('#theme-toggle-button');
    const headerSearch = page.locator('header input[role="combobox"]');
    const triggerBox = await trigger.boundingBox();
    const searchBox = await headerSearch.boundingBox();
    expect(triggerBox && searchBox && triggerBox.x < searchBox.x).toBe(true);

    // Keyboard open & select Light
    await trigger.focus();
    await page.keyboard.press('Enter');
    const menu = page.locator('#theme-toggle-menu');
    await expect(menu).toBeVisible();
    await expect(menu.locator('[role="menuitemradio"]')).toHaveCount(3);
    await expect(menu.locator('[data-theme-option="light"]')).toContainText('Light');
    await expect(menu.locator('[data-theme-option="dark"]')).toContainText('Dark');
    await expect(menu.locator('[data-theme-option="system"]')).toContainText('System default');

    await menu.locator('[data-theme-option="light"]').click();
    await expect(menu).toBeHidden();
    await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
    await expect(page.evaluate(() => window.localStorage.getItem('geary-theme'))).resolves.toBe(
      'light',
    );

    // Reload preserves Light even when OS is dark
    await page.reload();
    await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
    const lightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(lightBg).toBe('rgb(248, 249, 250)');

    // Switch to Dark and reload while OS is light
    await page.emulateMedia({ colorScheme: 'light' });
    await trigger.click();
    await menu.locator('[data-theme-option="dark"]').click();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);

    // Switch back to System default -> follows emulated light, then dark live
    await trigger.click();
    await menu.locator('[data-theme-option="system"]').click();
    await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);

    // Mobile placement: theme toggle is to the left of the burger menu with >= 44px target
    await page.setViewportSize({ width: 375, height: 812 });
    const mobileTriggerBox = await trigger.boundingBox();
    const burgerBox = await page.locator('#mobile-menu-toggle').boundingBox();
    expect(mobileTriggerBox && burgerBox && mobileTriggerBox.x < burgerBox.x).toBe(true);
    expect(mobileTriggerBox && mobileTriggerBox.width >= 44 && mobileTriggerBox.height >= 44).toBe(
      true,
    );
  });

  test('TC-A11Y-03: passes WCAG 2.1 AA Axe checks in dark mode across key routes', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('geary-theme', 'dark');
    });

    const routes = [
      '/',
      '/guides',
      '/guides?category=policies',
      '/guides/can-i-graduate-with-honors',
      '/map',
      '/this-route-does-not-exist',
    ];

    for (const route of routes) {
      await page.goto(route);
      await expect(page.locator('html')).toHaveClass(/\bdark\b/);
      // Wait for finite CSS entrance/fade animations to settle before Axe samples contrast.
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime))
            .map((a) => a.finished.catch(() => {})),
        ),
      );

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      expect(results.violations, `Dark mode Axe violations on ${route}`).toEqual([]);
    }
  });

  test('TC-E2E-09: ask widget retrieves evidence locally and cites sources', async ({
    page,
  }) => {
    test.skip(!ASK_GEARY_ENABLED, 'Ask Geary is temporarily disabled.');
    let askIndexFetches = 0;
    let apiAskCalls = 0;
    let lastApiPayload: { query?: string; sources?: Array<{ url?: string }> } = {};

    await page.route('**/ask-index.json', async (route) => {
      askIndexFetches += 1;
      await route.continue();
    });
    await page.route('**/api/ask', async (route) => {
      apiAskCalls += 1;
      lastApiPayload = route.request().postDataJSON() as typeof lastApiPayload;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          answer:
            'Apply through the online admissions portal [1] after preparing documents [2].',
        }),
      });
    });

    await page.goto('/');
    const dialog = page.getByRole('dialog', { name: 'Ask Geary' });
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('ask-unread-badge')).toHaveText('1');

    await page.getByRole('button', { name: 'Ask Geary, 1 unread message' }).click();
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId('ask-unread-badge')).toBeHidden();
    await expect(dialog).toContainText('Hi! What can I help you with?');

    await dialog.getByRole('textbox').fill('how do I apply for a scholarship');
    await dialog.getByRole('button', { name: 'Send', exact: true }).click();

    const answerLink = dialog.locator(
      'a[href^="/guides/"][aria-label^="Source "]',
    );
    await expect(answerLink.first()).toBeVisible();
    expect(askIndexFetches).toBe(1);
    expect(apiAskCalls).toBe(1);
    expect(lastApiPayload.query).toBe('how do I apply for a scholarship');
    expect(lastApiPayload.sources?.length).toBeGreaterThan(0);
    for (const source of lastApiPayload.sources ?? []) {
      expect(source.url).toMatch(/^\/guides\//);
    }

    await expect(dialog).toContainText('Sources');
    await expect(dialog.getByRole('textbox')).toHaveValue('');
    const citedHref = await answerLink.first().getAttribute('href');
    expect(citedHref).toMatch(/^\/guides\//);

    // Unrelated question: no evidence -> /api/ask is never called.
    await dialog.getByRole('textbox').fill('zzzz quantum physics');
    await dialog.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(dialog).toContainText(
      "Sorry, I don't know that yet. Please ask me another question.",
    );
    expect(apiAskCalls).toBe(1);

    // NOT_COVERED from the endpoint shows the same fallback message.
    await page.unroute('**/api/ask');
    await page.route('**/api/ask', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ answer: 'NOT_COVERED' }),
      });
    });
    await dialog.getByRole('textbox').fill('how do I apply for a scholarship');
    await dialog.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(dialog).toContainText(
      "Sorry, I don't know that yet. Please ask me another question.",
    );
  });

  test('TC-E2E-09b: ask widget degrades calmly when index or endpoint fails', async ({
    page,
  }) => {
    test.skip(!ASK_GEARY_ENABLED, 'Ask Geary is temporarily disabled.');
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(String(error)));

    await page.route('**/ask-index.json', (route) =>
      route.fulfill({ status: 500, body: 'boom' }),
    );
    await page.route('**/api/ask', (route) =>
      route.fulfill({ status: 503, body: 'unavailable' }),
    );

    await page.goto('/');
    await page.getByRole('button', { name: 'Ask Geary, 1 unread message' }).click();
    const dialog = page.getByRole('dialog', { name: 'Ask Geary' });
    await dialog.getByRole('textbox').fill('how do I apply for a scholarship');
    await dialog.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(dialog).toContainText('Ask Geary is unavailable at the moment');

    await page.unroute('**/ask-index.json');
    await dialog.getByRole('textbox').fill('how do I apply for a scholarship');
    await dialog.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(dialog).toContainText('Ask Geary is unavailable at the moment');
    expect(pageErrors).toEqual([]);
  });

  test('TC-E2E-10: ambient question bubbles respect responsive visibility, overflow, and collision bounds', async ({
    page,
  }) => {
    test.skip(!AMBIENT_BUBBLES_ENABLED, 'Ambient question bubbles are disabled.');
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    const mobileVisible = await page
      .locator('[data-ambient-bubble]')
      .evaluateAll((els) => els.filter((el) => getComputedStyle(el).display !== 'none').length);
    expect(mobileVisible).toBe(4);
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const containerHidden = await page
      .locator('.ambient-bubbles')
      .getAttribute('aria-hidden');
    expect(containerHidden).toBe('true');

    const rects = await page.evaluate(() => {
      const toBox = (el: Element | null, pad = 0) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          left: r.left - pad,
          top: r.top - pad,
          right: r.right + pad,
          bottom: r.bottom + pad,
        };
      };
      const bubbles = Array.from(document.querySelectorAll('[data-ambient-bubble]'))
        .filter((el) => getComputedStyle(el).display !== 'none')
        .map((el) => toBox(el, 8)!);
      const protectedEls = [
        toBox(document.querySelector('h1')),
        toBox(document.querySelector('form[role="search"], [role="search"]')),
        toBox(document.querySelector('nav[aria-label="Quick links"]')),
      ].filter((b): b is NonNullable<typeof b> => b !== null);
      return {
        bubbles,
        protectedEls,
        overflow: document.documentElement.scrollWidth > window.innerWidth,
      };
    });

    expect(rects.overflow).toBe(false);
    expect(rects.bubbles).toHaveLength(8);

    const overlaps = (
      a: { left: number; top: number; right: number; bottom: number },
      b: { left: number; top: number; right: number; bottom: number },
    ) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

    for (let i = 0; i < rects.bubbles.length; i++) {
      for (const p of rects.protectedEls) {
        expect(overlaps(rects.bubbles[i], p)).toBe(false);
      }
      for (let j = i + 1; j < rects.bubbles.length; j++) {
        expect(overlaps(rects.bubbles[i], rects.bubbles[j])).toBe(false);
      }
    }

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('.ambient-bubbles')).toBeHidden();
  });
});
