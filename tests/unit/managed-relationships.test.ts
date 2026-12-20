import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { getDb } from '#lib/server/db';
import { seedDatabase } from '../../scripts/seed-db';
import { inspectRelationships } from '#lib/server/relationship-impact';
import { removeRelationship, saveRelationship } from '#lib/server/managed-relationships';
import { managedDocumentOffice, managedGuideLinks, managedOfficeActions } from '#lib/server/public-relationships';
import {
  deleteDirectoryRecord, deleteDocument, updateCalendarMeta, upsertArticle, upsertCalendarEvent, upsertDirectoryRecord,
} from '#lib/server/repositories/admin';
import { loadCalendarDataset } from '#lib/server/repositories/calendar';
import { loadDirectoryBySlugFromDb } from '#lib/server/repositories/directories';
import type { ResourceRef } from '#lib/cross-feature';

test('manage seeded and new relationships through rename, reassignment, removal and reseeding', async () => {
  const temporary = mkdtempSync(join(tmpdir(), 'geary-integrations-'));
  const env = { TURSO_DATABASE_URL: `file:${join(temporary, 'test.db')}` };
  const actor = 'integration-test';
  const doc: ResourceRef = { domain: 'document', id: 'transcript-of-records' };
  const registrar = 'main-campus-office-of-the-university-registrar';
  const office: ResourceRef = { domain: 'directory', id: 'bulsu-offices:test-desk' };
  const guide: ResourceRef = { domain: 'guide', id: 'relationship-test-guide' };
  const base = { section: '', label: '', upcoming: false, review: false };
  try {
    const db = await getDb(env);
    await migrate(db, { migrationsFolder: join(import.meta.dir, '../../drizzle') });
    await seedDatabase(env.TURSO_DATABASE_URL);
    const initial = await inspectRelationships(db);
    expect(initial.references.filter(({ status }) => status === 'Broken' || status === 'Unavailable')).toEqual([]);
    const issuing = initial.structured.find((row) => row.kind === 'issuing-office' && row.ownerId === doc.id)!;
    expect(issuing.targetId).toBe('bulsu-offices:' + registrar);
    const dir = await loadDirectoryBySlugFromDb('bulsu-offices', env);
    if (!dir || 'isCustom' in dir || dir.slug !== 'bulsu-offices') throw new Error('Expected office seed');
    const example = dir.records.find((record) => record.id === registrar)!;
    await upsertDirectoryRecord('bulsu-offices', { ...example, id: 'test-desk', name: 'Temporary Desk' }, actor, env);

    await saveRelationship({ ...base, id: issuing.id, kind: 'issuing-office', owner: doc, target: office }, actor, env);
    await saveRelationship({ ...base, kind: 'office-location', owner: office, target: { domain: 'map', id: 'flores-hall::flores-cashier' } }, actor, env);
    await expect(saveRelationship({ ...base, kind: 'office-location', owner: office,
      target: { domain: 'map', id: 'e-library::flores-cashier' } }, actor, env)).rejects.toThrow('Missing resource');
    await upsertDirectoryRecord('bulsu-offices', { ...example, id: 'test-desk', name: 'Renamed Desk' }, actor, env);
    expect(await managedDocumentOffice(doc.id, undefined, env)).toMatchObject({
      name: 'Renamed Desk', mapHref: '/map?building=flores-hall&location=flores-cashier',
    });
    let actions = await managedOfficeActions([registrar, 'test-desk'], env);
    expect(actions?.[registrar]?.some((action) => action.href.endsWith(doc.id))).toBe(false);
    expect(actions?.['test-desk']?.some((action) => action.href.endsWith(doc.id))).toBe(true);

    const article = {
      slug: guide.id, title: 'Relationship test', category: 'academics-enrollment',
      updatedDate: '2026-12-20', body: '[Review this document](/documents/transcript-of-records)',
    };
    await upsertArticle(article, actor, env);
    await saveRelationship({ ...base, kind: 'guide-office', owner: guide, target: office, review: true }, actor, env);
    await expect(saveRelationship({ ...base, kind: 'guide-office', owner: guide, target: office }, actor, env)).rejects.toThrow('already has');
    expect((await managedGuideLinks(guide.id, '2026-12-20', env))?.actions).toEqual([]);
    const health = await inspectRelationships(db);
    expect(health.references).toEqual(expect.arrayContaining([
      expect.objectContaining({ owner: guide, target: doc, mechanism: 'Contextual' }),
      expect.objectContaining({ owner: guide, target: office, status: 'Review' }),
    ]));
    await expect(deleteDocument(doc.id, actor, env)).rejects.toThrow('incoming reference');
    await expect(deleteDirectoryRecord('bulsu-offices', 'test-desk', actor, env)).rejects.toThrow('incoming reference');
    await seedDatabase(env.TURSO_DATABASE_URL);
    actions = await managedOfficeActions(['test-desk'], env);
    expect(actions?.['test-desk']?.some((action) => action.href.endsWith(doc.id))).toBe(true);

    await upsertArticle({ ...article, body: 'The contextual link was removed.' }, actor, env);
    const guideLink = health.structured.find((row) => row.ownerId === guide.id)!;
    await removeRelationship(guideLink.id, guide, actor, env);
    await saveRelationship({ ...base, id: issuing.id, kind: 'issuing-office', owner: doc,
      target: { domain: 'directory', id: 'bulsu-offices:' + registrar } }, actor, env);
    await deleteDirectoryRecord('bulsu-offices', 'test-desk', actor, env);
    await seedDatabase(env.TURSO_DATABASE_URL);
    expect((await inspectRelationships(db)).resources.some((item) => item.id === office.id)).toBe(false);

    await upsertDirectoryRecord('bulsu-offices', { ...example, id: 'race-desk', name: 'Race Test Desk' }, actor, env);
    const raceTarget: ResourceRef = { domain: 'directory', id: 'bulsu-offices:race-desk' };
    const concurrent = await Promise.allSettled([
      saveRelationship({ ...base, kind: 'guide-office', owner: guide, target: raceTarget }, actor, env),
      deleteDirectoryRecord('bulsu-offices', 'race-desk', actor, env),
    ]);
    expect(concurrent.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const afterRace = await inspectRelationships(db);
    expect(afterRace.references.some((row) => row.target.id === raceTarget.id && row.status === 'Broken')).toBe(false);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});

test('calendar relationships keep an event ID through rescheduling and suppress inactive or expired windows', async () => {
  const temporary = mkdtempSync(join(tmpdir(), 'geary-calendar-lifecycle-'));
  const env = { TURSO_DATABASE_URL: `file:${join(temporary, 'test.db')}` };
  const guide = 'academic-load-prerequisites-and-residency';
  try {
    const db = await getDb(env);
    await migrate(db, { migrationsFolder: join(import.meta.dir, '../../drizzle') });
    await seedDatabase(env.TURSO_DATABASE_URL);
    const original = await loadCalendarDataset(env, true);
    const event = original.events.find((item) => item.id === '2027-04-10')!;
    const actor = 'integration-test';
    await upsertCalendarEvent({ ...event, month: '2027-05', monthLabel: 'May 2027', dateText: '12 to 14' }, actor, env);
    expect((await managedGuideLinks(guide, '2027-05-13', env))?.schedules).toEqual(expect.arrayContaining([
      expect.objectContaining({ action: expect.objectContaining({ href: '/calendar?month=2027-05&event=2027-04-10' }) }),
    ]));
    expect((await managedGuideLinks(guide, '2027-05-15', env))?.schedules.some((item) => item.action.href.includes(event.id))).toBe(false);
    await upsertCalendarEvent({ ...event, lifecycle: 'cancelled' }, actor, env);
    expect((await loadCalendarDataset(env)).events.some((item) => item.id === event.id)).toBe(false);
    expect((await inspectRelationships(db)).references.some((row) => row.owner.id === event.id && row.status === 'Unavailable')).toBe(true);
    await upsertCalendarEvent({ ...event, lifecycle: 'active', dateText: 'TBA' }, actor, env);
    expect((await managedGuideLinks(guide, '2027-04-01', env))?.schedules.some((item) => item.action.href.includes(event.id))).toBe(false);
    await updateCalendarMeta({ ...original.meta, academicYear: 'AY 2027–2028' }, actor, env);
    expect((await managedGuideLinks(guide, '2027-04-01', env))?.schedules).toEqual([]);
    expect((await inspectRelationships(db)).structured.find((row) => row.ownerId === event.id)?.cycle).toBe('AY 2026–2027');
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});
