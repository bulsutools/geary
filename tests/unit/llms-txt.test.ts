import { describe, expect, mock, test } from 'bun:test';

mock.module('$app/env/public', () => ({ PUBLIC_SITE_URL: undefined }));

const { GET: getLlmsTxt } = await import('../../src/routes/llms.txt/+server');
const { GET: getRobotsTxt } = await import('../../src/routes/robots.txt/+server');

describe('/llms.txt and /robots.txt', () => {
  test('GET /llms.txt returns valid llmstxt.org markdown with dynamic public links only', async () => {
    const res = await getLlmsTxt({
      url: new URL('https://geary.bulsu.tools/llms.txt'),
      platform: undefined,
    } as Parameters<typeof getLlmsTxt>[0]);

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(res.headers.get('cache-control')).toContain('public');

    const body = await res.text();
    expect(body.startsWith('# Geary\n\n> ')).toBe(true);
    expect(body).toContain('CC BY 4.0');
    expect(body).toContain('ODbL 1.0');
    expect(body).toContain('Apache-2.0');

    for (const heading of [
      '## Core pages',
      '## Public API and machine-readable data',
      '## Campuses',
      '## Directories',
      '## Documents',
      '## Student guides',
      '## Optional',
    ]) {
      expect(body).toContain(heading);
    }

    // All markdown link URLs must be absolute on the request origin and never reference /admin.
    const urls = [...body.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1] ?? '');
    expect(urls.length).toBeGreaterThan(20);
    for (const href of urls) {
      expect(href.startsWith('https://geary.bulsu.tools/')).toBe(true);
      expect(href).not.toContain('/admin');
    }

    // Dynamic entries from the seeded DB
    expect(body).toContain('https://geary.bulsu.tools/guides/');
    expect(body).toContain('https://geary.bulsu.tools/documents/');
    expect(body).toContain('https://geary.bulsu.tools/directories/');
    expect(body).toContain('https://geary.bulsu.tools/map?campus=');
  });

  test('GET /robots.txt includes sitemap and llms.txt comment', async () => {
    const res = await getRobotsTxt({
      url: new URL('https://geary.bulsu.tools/robots.txt'),
    } as Parameters<typeof getRobotsTxt>[0]);

    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain('Disallow: /admin');
    expect(body).toContain('Sitemap: https://geary.bulsu.tools/sitemap.xml');
    expect(body).toContain('# LLM index: https://geary.bulsu.tools/llms.txt');
  });
});
