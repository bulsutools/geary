import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { getDb } from '#lib/server/db';
import { articles } from '#lib/server/db/schema';
import { getCachedAskIndex, setCachedAskIndex } from '#lib/server/cache-purge';
import { seedDatabase } from '../../scripts/seed-db';
import { deleteCalendarEvent, upsertCalendarEvent, upsertDocument } from '#lib/server/repositories/admin';
import { loadCalendarDataset } from '#lib/server/repositories/calendar';
import { loadDocumentBySlugFromDb } from '#lib/server/repositories/documents';
import { existingGuideSlugs, issuingOfficeAction } from '#lib/server/resource-integrations';
import { loadArticlesFromRawMap } from '#lib/server/markdown';
import { ALL_DOCUMENTS } from '../../src/content/documents';
import { ALL_DIRECTORIES } from '../../src/content/directories';
import { expect, spyOn, test } from 'bun:test';
import { ACADEMIC_CALENDAR_META, CALENDAR_CATEGORIES, type CalendarEvent } from "#lib/calendar-types";
import { applicableCalendarActions, upcomingGuideSchedules } from "#lib/server/calendar-integrations";
import { ACADEMIC_CALENDAR_EVENTS, flattenCalendarMonths } from '#lib/server/data/academic-calendar';
import { CAMPUS_BUILDINGS } from '#lib/server/data/campus-map';
import { directoryRecordHref, findDirectoryRecord, resolveMapHref } from '#lib/resource-links';

test('directory record links survive display-name changes and can fail without a match', () => {
  const records = [{ id: 'main-campus-registrar', name: 'Renamed office' }];
  expect(findDirectoryRecord(records, 'main-campus-registrar')?.name).toBe('Renamed office');
  expect(findDirectoryRecord(records, 'missing')).toBeUndefined();
  expect(directoryRecordHref('bulsu-offices', records[0]!.id)).toBe('/directories/bulsu-offices?record=main-campus-registrar');
});

test('map links require the designated location to belong to the designated building', () => {
  expect(resolveMapHref(CAMPUS_BUILDINGS, { building: 'flores-hall', location: 'registrar' }))
    .toBe('/map?building=flores-hall&location=registrar');
  expect(resolveMapHref(CAMPUS_BUILDINGS, { building: 'e-library', location: 'registrar' })).toBeUndefined();
  expect(resolveMapHref(CAMPUS_BUILDINGS, { building: 'missing' })).toBeUndefined();
});

test('published calendar identifiers still point to their original events', () => {
  const byId = new Map(ACADEMIC_CALENDAR_EVENTS.map((event) => [event.id, event]));
  expect(byId.size).toBe(ACADEMIC_CALENDAR_EVENTS.length);
  expect(byId.get('2026-08-15')?.title).toContain('leave of absence');
  expect(byId.get('2027-06-07')?.title).toBe('Application of Petitioned Classes for 1st Semester AY 2027-2028');
});

test('seed events keep their explicit IDs after reordering, insertion, and a title or date edit', () => {
  const a = { id: '2026-06-01', dateText: '29', category: 'all' as const, title: 'Original title' };
  const b = { ...a, id: '2026-06-02' };
  const inserted = { ...a, id: 'ay-2026-2027-added' };
  const edited = { ...a, dateText: '30', title: 'Revised title' };
  const events = flattenCalendarMonths([{ month: '2026-06', monthLabel: 'June 2026', events: [b, inserted, edited] }]);
  expect(events.map((event) => event.id)).toEqual([b.id, inserted.id, a.id]);
  expect(events.find((event) => event.id === a.id)?.dateText).toBe('30');
});

test('guide schedules use live dates and suppress past, TBA, missing, or mismatched legacy event records', () => {
  const event = ACADEMIC_CALENDAR_EVENTS.find((item) => item.id === '2027-04-10')!;
  const calendar = { meta: ACADEMIC_CALENDAR_META, categories: CALENDAR_CATEGORIES };
  const slug = 'academic-load-prerequisites-and-residency';
  const schedule = (events: CalendarEvent[], today = '2027-01-01') => upcomingGuideSchedules({ ...calendar, events }, slug, today);
  expect(schedule([{ ...event, dateText: '15 to 17' }])[0]?.date).toContain('15');
  expect(schedule([event], '2027-04-15')).toEqual([]);
  expect(schedule([{ ...event, dateText: 'TBA' }])).toEqual([]);
  expect(schedule([{ ...event, title: 'A different event', category: 'graduate-school' }])).toEqual([]);
  expect(schedule([{ ...event, month: '2028-04' }])).toEqual([]);
  expect(schedule([])).toEqual([]);
  expect(applicableCalendarActions({ ...calendar, events: [] }, {
    [event.id]: [{ href: '/guides/example', label: 'Example', destination: 'guide' }],
  })).toEqual({});
});

test('checked-in cross-feature links resolve to canonical resources and map parents', () => {
  const root = join(import.meta.dir, '../../src/content/articles');
  const input = Object.fromEntries(readdirSync(root).filter((name) => name.endsWith('.md'))
    .map((name) => [name, readFileSync(join(root, name), 'utf8')]));
  const guides = new Map(loadArticlesFromRawMap(input).map((guide) => [guide.slug, guide]));
  const docs = new Set(ALL_DOCUMENTS.map((doc) => doc.slug));
  const directories = new Map(ALL_DIRECTORIES.map((dir) => [dir.slug, dir]));
  const guideLinks = [...guides.values()].flatMap((guide) =>
    [...guide.html.matchAll(/href="(\/(?:documents|directories|map)\b[^"]*)"/g)].map((match) => match[1]!),
  );
  const documentLinks = ALL_DOCUMENTS.flatMap((doc) => [
    doc.issuingOffice?.mapHref,
    ...(doc.steps ?? []).map((step) => step.officeMapHref),
    ...(doc.resources ?? []).map((item) => item.href),
  ]).filter((href): href is string => !!href);
  expect(guideLinks.length).toBeGreaterThan(10);
  for (const href of [...guideLinks, ...documentLinks]) {
    const url = new URL(href.replaceAll('&amp;', '&'), 'https://geary.example');
    const [, domain, slug] = url.pathname.split('/');
    if (domain === 'map') {
      const building = url.searchParams.get('building');
      if (building) expect(resolveMapHref(CAMPUS_BUILDINGS, { building, location: url.searchParams.get('location') ?? undefined })).toBeDefined();
    } else if (domain === 'documents' && slug) {
      expect(docs.has(slug)).toBe(true);
    } else if (domain === 'directories' && slug) {
      const directory = directories.get(slug as Parameters<typeof directories.get>[0]);
      expect(directory).toBeDefined();
      const id = url.searchParams.get('record');
      if (id) expect(directory?.records.some((record) => record.id === id)).toBe(true);
    } else if (domain === 'guides' && slug) {
      const guide = guides.get(slug);
      expect(guide).toBeDefined();
      if (url.hash) expect(guide?.headings.some((heading) => heading.slug === url.hash.slice(1))).toBe(true);
    }
  }
  const offices = ALL_DIRECTORIES.find((dir) => !('isCustom' in dir) && dir.slug === 'bulsu-offices');
  for (const doc of ALL_DOCUMENTS) {
    const id = doc.issuingOffice?.directoryRecordId;
    if (id) expect(offices?.records.some((record) => record.id === id)).toBe(true);
  }
});

test('calendar reseeding preserves edited and deleted rows and admin updates invalidate public caches', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'geary-resource-validation-'));
  const env = {
    TURSO_DATABASE_URL: `file:${join(dir, 'test.db')}`,
    CLOUDFLARE_ZONE_ID: 'test-zone',
    CLOUDFLARE_API_TOKEN: 'test-token',
  };
  const cacheRequests: string[] = [];
  const mockFetch = Object.assign(async (input: Parameters<typeof fetch>[0]) => {
    cacheRequests.push(String(input));
    return new Response(null, { status: 204 });
  }, { preconnect: fetch.preconnect });
  const fetchSpy = spyOn(globalThis, 'fetch').mockImplementation(mockFetch);
  try {
    const db = await getDb(env);
    await migrate(db, { migrationsFolder: join(import.meta.dir, '../../drizzle') });
    await seedDatabase(env.TURSO_DATABASE_URL);
    const event = ACADEMIC_CALENDAR_EVENTS.find((item) => item.id === '2027-04-10')!;
    setCachedAskIndex([]);
    await upsertCalendarEvent({ ...event, dateText: '15 to 17' }, 'test-admin', env);
    await deleteCalendarEvent('2027-06-07', 'test-admin', env);
    const tor = (await loadDocumentBySlugFromDb('transcript-of-records', env))!;
    const [oldArticle] = await db.select().from(articles).limit(1);
    await db.insert(articles).values({ ...oldArticle!, slug: tor.slug });
    expect(await existingGuideSlugs([tor.slug, oldArticle!.slug], env)).toEqual(new Set([oldArticle!.slug]));
    expect((await issuingOfficeAction(tor.issuingOffice, env))?.href).toContain('main-campus-office-of-the-university-registrar');
    expect(await issuingOfficeAction({ ...tor.issuingOffice!, campus: 'Bustos Campus' }, env)).toBeUndefined();
    await upsertDocument(tor, 'test-admin', env);
    expect(getCachedAskIndex()).toBeNull();
    expect(cacheRequests.filter((url) => url.endsWith('/purge_cache'))).toHaveLength(3);

    await seedDatabase(env.TURSO_DATABASE_URL);
    const { events } = await loadCalendarDataset(env);
    expect(events.find((item) => item.id === event.id)?.dateText).toBe('15 to 17');
    expect(events.some((item) => item.id === '2027-06-07')).toBe(false);
  } finally {
    fetchSpy.mockRestore();
    rmSync(dir, { recursive: true, force: true });
  }
});
