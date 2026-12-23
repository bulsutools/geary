import { describe, expect, test } from 'bun:test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as adminRepo from '../../src/lib/server/repositories/admin';

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (full.endsWith('.ts') || full.endsWith('.svelte')) out.push(full);
  }
  return out;
}

describe('Engineering guardrails (ENG-TEST-001, ENG-OBS-001, ENG-QUAL-001)', () => {
  test('wrangler.jsonc enables Workers observability with query-string redaction', () => {
    const wrangler = JSON.parse(readFileSync('wrangler.jsonc', 'utf8')) as {
      compatibility_flags?: string[];
      observability?: {
        redact_query_string?: boolean;
        logs?: { enabled?: boolean; invocation_logs?: boolean; persist?: boolean };
        issues?: { enabled?: boolean };
      };
    };
    expect(wrangler.compatibility_flags).toContain('nodejs_compat');
    expect(wrangler.observability?.redact_query_string).toBe(true);
    expect(wrangler.observability?.logs?.enabled).toBe(true);
    expect(wrangler.observability?.logs?.invocation_logs).toBe(true);
    expect(wrangler.observability?.logs?.persist).toBe(true);
    expect(wrangler.observability?.issues?.enabled).toBe(true);
  });

  test('server routes and repositories route error logging through logServerError', () => {
    const files = [...walk('src/lib/server'), ...walk('src/routes')].filter(
      (f) => !f.endsWith('src/lib/server/log.ts'),
    );
    const offenders = files.filter((f) => readFileSync(f, 'utf8').includes('console.error('));
    expect(offenders).toEqual([]);
  });

  test('decomposed admin repository barrel preserves expected domain exports', () => {
    for (const fn of [
      'getAdminOverview',
      'listAdminOverviewActivity',
      'upsertArticle',
      'deleteArticle',
      'updateCalendarMeta',
      'upsertCalendarEvent',
      'createMapBuilding',
      'upsertMapLocation',
      'upsertDocument',
      'createDirectoryCollection',
      'upsertDirectoryRecord',
      'listAdminUsers',
      'authenticateEditor',
    ] as const) {
      expect(typeof (adminRepo as Record<string, unknown>)[fn]).toBe('function');
    }
  });
});
