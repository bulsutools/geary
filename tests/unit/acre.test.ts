import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { sql } from 'drizzle-orm';
import { collectInternalHrefs } from '../../src/lib/acre-detect';
import { seedDatabase } from '../../scripts/seed-db';
import { getDb } from '../../src/lib/server/db';
import { upsertArticle, deleteArticle, upsertDocument } from '../../src/lib/server/repositories/admin';
import { indexResource, rebuildAcreIndex, inspectAcreEntity, loadAcreMonitoring } from '../../src/lib/server/directories/acre';
import { collectDocumentReferenceHrefs } from '../../src/lib/document-reference-hrefs';
import {
  loadPublicActionsForHrefs,
  loadPublicRelationshipsForEntity,
  mergeRelatedActions,
} from '../../src/lib/server/directories/public-relations';
import { saveDirectoryRelationship } from '../../src/lib/server/directories/relationships';

const folder = mkdtempSync(join(tmpdir(), 'geary-acre-test-'));
const env = { TURSO_DATABASE_URL: 'file:' + join(folder, 'test.db') };
const db = await getDb(env);

beforeAll(async () => {
  await migrate(db, { migrationsFolder: './drizzle' });
  await seedDatabase(env.TURSO_DATABASE_URL);
});
afterAll(() => rmSync(folder, { recursive: true, force: true }));

test('extracts markdown, html, and guide-card hrefs without plain-text titles', () => {
  const hrefs = collectInternalHrefs('See [TOR](/documents/transcript-of-records) and Office of the Registrar. <a href="/guides/bulsu-library-guide">Library</a>');
  expect(hrefs).toContain('/documents/transcript-of-records');
  expect(hrefs).toContain('/guides/bulsu-library-guide');
  expect(hrefs.some((href) => href.includes('Registrar'))).toBe(false);
  expect(collectInternalHrefs('Map: [Clinic](/map?building=flores-hall&location=clinic).')).toContain('/map?building=flores-hall&location=clinic');
  expect(collectInternalHrefs('[mail](mailto:office@bulsu.edu.ph) [data](data:text/html,hi) [js](javascript:alert(1)) [vb](vbscript:msgbox(1))')).toEqual([]);
});

test('indexes cross-type and same-type references and deduplicates repeats', async () => {
  await indexResource(db, 'guide:bulsu-graduation-requirements');
  const outgoing = await db.all<{ target_id: string }>(sql`
    select target_id from directory_relationships
    where source_id='guide:bulsu-graduation-requirements' and kind='references'
  `);
  expect(outgoing.some((row) => row.target_id === 'document:transcript-of-records')).toBe(true);
  const related = await loadPublicRelationshipsForEntity('document:transcript-of-records', env, db);
  expect(related.some((item) => item.href === '/guides/bulsu-graduation-requirements')).toBe(true);

  await indexResource(db, 'guide:bulsu-library-guide');
  const sameType = await db.all<{ target_id: string }>(sql`
    select target_id from directory_relationships
    where source_id='guide:bulsu-library-guide' and target_id='guide:bulsu-graduation-requirements'
  `);
  expect(sameType).toHaveLength(1);
});

test('reconciles added and removed references and ignores generated related-resource markup', async () => {
  const slug = 'acre-temp-guide';
  await upsertArticle({
    slug, title: 'ACRE temp guide', category: 'graduation', updatedDate: '2026-12-24',
    body: 'Read the [TOR](/documents/transcript-of-records) procedure.',
  }, 'acre-admin', env);
  let related = await loadPublicRelationshipsForEntity('document:transcript-of-records', env, db);
  expect(related.some((item) => item.href === '/guides/' + slug)).toBe(true);

  await upsertArticle({
    slug, title: 'ACRE temp guide', category: 'graduation', updatedDate: '2026-12-24',
    body: 'No internal links remain. Related resources listed here are generated UI only.',
  }, 'acre-admin', env);
  related = await loadPublicRelationshipsForEntity('document:transcript-of-records', env, db);
  expect(related.some((item) => item.href === '/guides/' + slug)).toBe(false);

  await upsertArticle({
    slug, title: 'ACRE temp guide renamed title', category: 'graduation', updatedDate: '2026-12-24',
    body: 'See [library](/guides/bulsu-library-guide) and [library again](/guides/bulsu-library-guide).',
  }, 'acre-admin', env);
  const duplicates = await db.all(sql`
    select id from directory_relationships
    where source_id=${'guide:' + slug} and target_id='guide:bulsu-library-guide' and kind='references'
  `);
  expect(duplicates).toHaveLength(1);

  await deleteArticle(slug, 'acre-admin', env);
  related = await loadPublicRelationshipsForEntity('guide:bulsu-library-guide', env, db);
  expect(related.some((item) => item.href === '/guides/' + slug)).toBe(false);
});

test('records unresolved internal references and skips external and self links', async () => {
  const slug = 'acre-unresolved-guide';
  await upsertArticle({
    slug, title: 'Unresolved guide', category: 'graduation', updatedDate: '2026-12-24',
    body: 'Broken [missing](/documents/does-not-exist) self [me](/guides/acre-unresolved-guide) and [site](https://example.com).',
  }, 'acre-admin', env);
  const inspection = await inspectAcreEntity('guide:' + slug, env);
  expect(inspection.unresolved.some((row) => row.href.includes('does-not-exist'))).toBe(true);
  expect(inspection.outgoing.some((row) => row.targetId === 'guide:' + slug)).toBe(false);
  expect(inspection.unresolved.map((row) => row.href)).not.toContain('https://example.com');
  await deleteArticle(slug, 'acre-admin', env);
});

test('hides unpublished calendar events from related resources and preserves manual structured edges', async () => {
  await saveDirectoryRelationship({
    kind: 'requires', sourceId: 'event:2027-04-10', targetId: 'document:transcript-of-records',
  }, 'acre-admin', env);
  await db.run(sql`update calendar_events set lifecycle='cancelled' where id='2027-04-10'`);
  try {
    const related = await loadPublicRelationshipsForEntity('document:transcript-of-records', env, db);
    expect(related.some((item) => item.href.includes('event=2027-04-10'))).toBe(false);
  } finally {
    await db.run(sql`update calendar_events set lifecycle='active' where id='2027-04-10'`);
  }
});

test('related resources collapse office directory and map presentations onto one destination', async () => {
  const related = await loadPublicRelationshipsForEntity('document:transcript-of-records', env, db);
  const registrar = related.filter((item) => item.label === 'Office of the University Registrar');
  expect(registrar).toHaveLength(1);
  expect(registrar[0]?.href).toBe('/directories/satellite-campus-offices?record=main-campus-office-of-the-university-registrar');
  expect(related.some((item) => item.href.includes('location=registrar'))).toBe(false);
  expect(related.some((item) => item.href.includes('location=flores-cashier'))).toBe(false);
  expect(related.some((item) => item.href === '/directories/satellite-campus-offices?record=main-campus-cashiers-office')).toBe(true);

  const office = await loadPublicRelationshipsForEntity(
    'record:satellite-campus-offices:main-campus-office-of-the-university-registrar',
    env,
    db,
  );
  expect(office.some((item) => item.href === '/map?building=flores-hall&location=registrar')).toBe(true);
  expect(office.some((item) => item.href === '/guides/bulsu-graduation-requirements')).toBe(true);

  const scoped = await loadPublicRelationshipsForEntity('guide:bulsu-graduation-requirements', env, db);
  expect(scoped.some((item) => item.href === '/directories/satellite-campus-offices?record=main-campus-office-of-the-university-registrar')).toBe(true);
  expect(scoped.some((item) => item.href.includes('location=registrar'))).toBe(false);
});

test('rebuild is idempotent and restores derived edges after a wipe', async () => {
  await db.run(sql`delete from directory_relationships where id like 'acre:%'`);
  const first = await rebuildAcreIndex(env, db);
  const second = await rebuildAcreIndex(env, db);
  expect(first.failures).toEqual([]);
  expect(second.indexed).toBe(first.indexed);
  const related = await loadPublicRelationshipsForEntity('document:transcript-of-records', env, db);
  expect(related.some((item) => item.href === '/guides/bulsu-graduation-requirements')).toBe(true);
  const monitoring = await loadAcreMonitoring(env);
  expect(monitoring.counts?.relationships).toBeGreaterThan(0);
});

test('circular references remain queryable from both sides', async () => {
  await upsertArticle({
    slug: 'acre-cycle-a', title: 'Cycle A', category: 'graduation', updatedDate: '2026-12-24',
    body: 'See [B](/guides/acre-cycle-b).', isNew: true,
  }, 'acre-admin', env);
  await upsertArticle({
    slug: 'acre-cycle-b', title: 'Cycle B', category: 'graduation', updatedDate: '2026-12-24',
    body: 'See [A](/guides/acre-cycle-a).', isNew: true,
  }, 'acre-admin', env);
  await indexResource(db, 'guide:acre-cycle-a');
  await indexResource(db, 'guide:acre-cycle-b');
  const a = await loadPublicRelationshipsForEntity('guide:acre-cycle-a', env, db);
  const b = await loadPublicRelationshipsForEntity('guide:acre-cycle-b', env, db);
  expect(a.some((item) => item.href === '/guides/acre-cycle-b')).toBe(true);
  expect(b.some((item) => item.href === '/guides/acre-cycle-a')).toBe(true);
  await deleteArticle('acre-cycle-a', 'acre-admin', env);
  await deleteArticle('acre-cycle-b', 'acre-admin', env);
});

test('document structured fields reindex without duplicating issuer edges', async () => {
  const { loadDocumentBySlugFromDb } = await import('../../src/lib/server/repositories/documents');
  const document = await loadDocumentBySlugFromDb('transcript-of-records', env);
  expect(document).toBeDefined();
  await upsertDocument({ ...document!, additionalNotesMarkdown: 'See [graduation](/guides/bulsu-graduation-requirements).' }, 'acre-admin', env);
  const inspection = await inspectAcreEntity('document:transcript-of-records', env);
  expect(inspection.outgoing.some((row) => row.targetId === 'guide:bulsu-graduation-requirements')).toBe(true);
  const issuers = inspection.outgoing.filter((row) => row.kind === 'issued-by');
  expect(issuers.length).toBeLessThanOrEqual(1);
});

test('document office directory IDs stay in Related Resources when the map href is omitted', async () => {
  const { loadDocumentBySlugFromDb } = await import('../../src/lib/server/repositories/documents');
  const original = await loadDocumentBySlugFromDb('transcript-of-records', env);
  expect(original).toBeDefined();
  const cashierHref = '/directories/satellite-campus-offices?record=main-campus-cashiers-office';
  try {
    await upsertDocument({
      ...original!,
      steps: original!.steps?.map((step) => step.office === "Cashier's Office"
        ? { ...step, officeDirectoryRecordId: 'main-campus-cashiers-office', officeMapHref: undefined }
        : step),
    }, 'acre-admin', env);
    const inspection = await inspectAcreEntity('document:transcript-of-records', env);
    expect(inspection.outgoing.some((row) => row.targetId === 'record:satellite-campus-offices:main-campus-cashiers-office')).toBe(true);
    const related = await loadPublicRelationshipsForEntity('document:transcript-of-records', env, db);
    expect(related.some((item) => item.href === cashierHref)).toBe(true);

    await db.run(sql`delete from directory_relationships where source_id='document:transcript-of-records' and target_id='record:satellite-campus-offices:main-campus-cashiers-office'`);
    const saved = await loadDocumentBySlugFromDb('transcript-of-records', env);
    const linked = await loadPublicActionsForHrefs(
      'document:transcript-of-records',
      collectDocumentReferenceHrefs(saved!),
      env,
      db,
    );
    const merged = mergeRelatedActions(
      await loadPublicRelationshipsForEntity('document:transcript-of-records', env, db),
      linked,
    );
    expect(merged.some((item) => item.href === cashierHref && item.label === "Cashier's Office")).toBe(true);
  } finally {
    await upsertDocument(original!, 'acre-admin', env);
  }
});
