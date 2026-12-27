import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { articles } from '../../src/lib/server/db/schema';
import { getDb } from '../../src/lib/server/db';
import { contributionSchema, countNewContributions, createContribution, deleteContribution, listContributions } from '../../src/lib/server/repositories/contributions';
import { verifyTurnstile } from '../../src/lib/server/turnstile';
import { resetRateLimits } from '../../src/lib/server/rate-limit';
import { actions as publicActions } from '../../src/routes/contribute/+page.server';
import { actions as adminActions } from '../../src/routes/admin/contributions/[id]/+page.server';

const dbPath = resolve(import.meta.dir, '.tmp-contributions.db');
const env = { TURSO_DATABASE_URL: `file:${dbPath}`, HCAPTCHA_SECRET_KEY: 'unit-test-secret' };
const valid = { type: 'correction' as const, message: 'Please check the deadline.', sourceUrl: 'https://example.com/source', name: '', email: '' };

describe('Contribution submission and review', () => {
  beforeAll(async () => {
    await migrate(await getDb(env), { migrationsFolder: resolve(import.meta.dir, '../../drizzle') });
    resetRateLimits();
  });
  afterAll(() => {
    for (const suffix of ['', '-wal', '-shm']) {
      try { unlinkSync(`${dbPath}${suffix}`); } catch { /* already removed */ }
    }
  });

  test('hCaptcha requires successful server verification and handles outages', async () => {
    const ok = (async (input: unknown, init?: RequestInit) => {
      expect(String(input)).toBe('https://api.hcaptcha.com/siteverify');
      expect(String(init?.body)).toBe('secret=secret&response=token');
      return Response.json({ success: true });
    }) as typeof fetch;
    expect(await verifyTurnstile('token', 'secret', ok)).toBe(true);
    expect(await verifyTurnstile('', 'secret', ok)).toBe(false);
    expect(await verifyTurnstile('token', '', ok)).toBe(false);
    expect(await verifyTurnstile('token', 'secret', (async () => Response.json({ success: false })) as unknown as typeof fetch)).toBe(false);
    expect(await verifyTurnstile('token', 'secret', (async () => { throw new Error('unavailable'); }) as unknown as typeof fetch)).toBe(false);
  });

  test('stores optional contact details and validates supplied email', async () => {
    expect(contributionSchema.safeParse({ ...valid, email: 'not-an-email' }).success).toBe(false);
    await createContribution({ ...valid, name: '  Reader  ', email: 'reader@example.com' }, env);
    const [item] = await listContributions(env);
    expect(item).toMatchObject({ name: 'Reader', email: 'reader@example.com' });
    await deleteContribution(item.id, 'admin', env);
  });

  test('guide suggestions validate and persist server-resolved context', async () => {
    resetRateLimits();
    await (await getDb(env)).insert(articles).values({
      slug: 'context-test-guide', title: 'Context test guide', category: 'academics',
      updatedDate: '2026-01-01', body: 'Guide body', html: '<p>Guide body</p>',
      headingsJson: '[]', preview: 'Guide preview',
    });
    const submit = async (guideSlug: string, accepted = true) => {
      const request = new Request('http://localhost/contribute', { method: 'POST',
        body: new URLSearchParams({ ...valid, guideSlug, improvement: 'Missing information',
          privacyAccepted: 'yes', 'h-captcha-response': 'token' }),
      });
      return publicActions.default({ request,
        fetch: (async () => Response.json({ success: accepted })) as unknown as typeof fetch,
        platform: { env }, getClientAddress: () => '127.0.0.46',
      } as unknown as Parameters<typeof publicActions.default>[0]);
    };
    expect(await submit('nonexistent-guide')).toMatchObject({ status: 400 });
    expect(await submit('context-test-guide', false)).toMatchObject({ status: 400 });
    expect(await listContributions(env)).toHaveLength(0);
    expect(await submit('context-test-guide')).toEqual({ success: true });
    const [item] = await listContributions(env);
    expect(item.message).toContain('Student guide: Context test guide');
    expect(item.message).toContain('Guide slug: context-test-guide');
    expect(item.message).toContain('Improvement: Missing information');
    expect(item.message).toContain(valid.message);
    await deleteContribution(item.id, 'admin', env);
    resetRateLimits();
  });

  test('only verified valid submissions are saved; role checks protect review and deletion', async () => {
    const submit = async (values: Record<string, string>, accepted: boolean) => {
      const request = new Request('http://localhost/contribute', { method: 'POST', body: new URLSearchParams(values) });
      const fetch = (async () => Response.json({ success: accepted })) as unknown as typeof globalThis.fetch;
      return publicActions.default({ request, fetch, platform: { env }, getClientAddress: () => '127.0.0.45' } as unknown as Parameters<typeof publicActions.default>[0]);
    };
    const noConsent = await submit({ ...valid, 'h-captcha-response': 'token' }, true);
    expect(noConsent).toMatchObject({ status: 400 });
    expect(await listContributions(env)).toHaveLength(0);
    const rejected = await submit({ ...valid, privacyAccepted: 'yes', 'h-captcha-response': 'rejected' }, false);
    expect(rejected).toMatchObject({ status: 400, data: { values: { ...valid, privacyAccepted: 'yes' } } });
    expect(await listContributions(env)).toHaveLength(0);
    const invalid = await submit({ ...valid, privacyAccepted: 'yes', sourceUrl: 'javascript:alert(1)', 'h-captcha-response': 'token' }, true);
    expect(invalid).toMatchObject({ status: 400 });
    expect(await listContributions(env)).toHaveLength(0);
    const accepted = await submit({ ...valid, privacyAccepted: 'yes', 'h-captcha-response': 'token' }, true);
    expect(accepted).toEqual({ success: true });
    const [item] = await listContributions(env);
    expect(item).toMatchObject({ type: 'correction', message: valid.message, name: null, email: null, status: 'new' });
    expect(await countNewContributions(env)).toBe(1);
    const request = (data: Record<string, string>) => new Request('http://localhost/admin/contributions', { method: 'POST', body: new URLSearchParams(data) });
    const editor = { githubLogin: 'editor@example.com', role: 'editor' as const };
    await adminActions.updateStatus({ request: request({ status: 'in-review' }), params: { id: item.id }, locals: { adminUser: editor }, platform: { env } } as unknown as Parameters<typeof adminActions.updateStatus>[0]);
    expect(await countNewContributions(env)).toBe(0);
    expect((await listContributions(env))[0]?.status).toBe('in-review');
    await expect(adminActions.delete({ request: request({}), params: { id: item.id }, locals: { adminUser: editor }, platform: { env } } as unknown as Parameters<typeof adminActions.delete>[0])).rejects.toMatchObject({ status: 403 });
    await expect(adminActions.delete({ request: request({}), params: { id: item.id }, locals: { adminUser: { ...editor, role: 'admin' } }, platform: { env } } as unknown as Parameters<typeof adminActions.delete>[0])).rejects.toMatchObject({ status: 303, location: '/admin/contributions?deleted=1' });
    expect(await listContributions(env)).toHaveLength(0);
    const db = await getDb(env);
    const logs = await db.query.adminAuditLogs.findMany();
    expect(JSON.stringify(logs)).not.toContain(valid.message);
    expect(JSON.stringify(logs)).not.toContain(valid.sourceUrl);
  });
});
