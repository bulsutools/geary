/// <reference types="bun" />
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { ADMIN_TOOL_DEFINITIONS, handleAdminJsonRpc } from '../../scripts/mcp-admin';
import { getDb } from '../../src/lib/server/db';
import { upsertMapGate } from '../../src/lib/server/repositories/admin';
import { mapGates, mapLocations } from '../../src/lib/server/db/schema';
import { eq } from 'drizzle-orm';

const TEST_DB_PATH = resolve(import.meta.dir, '.tmp-mcp-admin.db');
const TEST_ENV = { TURSO_DATABASE_URL: `file:${TEST_DB_PATH}` };
const TEST_ACTOR = 'mcp-test-actor';

function parseToolPayload(res: unknown): { data: Record<string, unknown>; isError: boolean } {
  const rpc = res as {
    result: { content: Array<{ type: string; text: string }>; isError?: boolean };
  };
  return {
    data: JSON.parse(rpc.result.content[0].text) as Record<string, unknown>,
    isError: Boolean(rpc.result.isError),
  };
}

describe('Local Admin MCP Server (scripts/mcp-admin.ts)', () => {
  beforeAll(async () => {
    const db = await getDb(TEST_ENV);
    await migrate(db, { migrationsFolder: resolve(import.meta.dir, '../../drizzle') });
  });

  afterAll(() => {
    for (const suffix of ['', '-wal', '-shm']) {
      try {
        unlinkSync(`${TEST_DB_PATH}${suffix}`);
      } catch {
        // Ignore missing temp files
      }
    }
  });

  test('handles initialize, notifications, ping, tools/list, and protocol errors', async () => {
    const init = (await handleAdminJsonRpc(
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } },
      TEST_ENV,
      TEST_ACTOR,
    )) as { result: { protocolVersion: string; serverInfo: { name: string } } };
    expect(init.result.protocolVersion).toBe('2025-06-18');
    expect(init.result.serverInfo.name).toBe('geary-mcp-admin');

    expect(
      await handleAdminJsonRpc({ jsonrpc: '2.0', method: 'notifications/initialized' }, TEST_ENV),
    ).toBeNull();

    const list = (await handleAdminJsonRpc(
      { jsonrpc: '2.0', id: 2, method: 'tools/list' },
      TEST_ENV,
    )) as { result: { tools: unknown[] } };
    expect(list.result.tools.length).toBe(ADMIN_TOOL_DEFINITIONS.length);

    const badMethod = (await handleAdminJsonRpc(
      { jsonrpc: '2.0', id: 3, method: 'nope' },
      TEST_ENV,
    )) as { error: { code: number } };
    expect(badMethod.error.code).toBe(-32601);

    const badTool = (await handleAdminJsonRpc(
      { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'unknown_tool' } },
      TEST_ENV,
    )) as { error: { code: number } };
    expect(badTool.error.code).toBe(-32602);
  });

  test('runs article CRUD with Zod validation and audit logging', async () => {
    // Reject invalid article slug
    const badSlugRes = await handleAdminJsonRpc(
      {
        jsonrpc: '2.0',
        id: 10,
        method: 'tools/call',
        params: {
          name: 'upsert_article',
          arguments: {
            slug: '../bad-slug',
            title: 'Bad',
            category: 'academics',
            body: 'Body',
          },
        },
      },
      TEST_ENV,
      TEST_ACTOR,
    );
    expect(parseToolPayload(badSlugRes).isError).toBe(true);

    // Create valid article
    const createRes = await handleAdminJsonRpc(
      {
        jsonrpc: '2.0',
        id: 11,
        method: 'tools/call',
        params: {
          name: 'upsert_article',
          arguments: {
            slug: 'mcp-test-article',
            title: 'MCP Test Article',
            category: 'Academics',
            updatedDate: '2026-12-16',
            sources: [{ label: 'BulSU', url: 'https://bulsu.edu.ph' }],
            body: '## Section\n\nContent here.',
            isNew: true,
          },
        },
      },
      TEST_ENV,
      TEST_ACTOR,
    );
    const created = parseToolPayload(createRes);
    expect(created.isError).toBe(false);
    expect(created.data.slug).toBe('mcp-test-article');

    const getRes = await handleAdminJsonRpc(
      {
        jsonrpc: '2.0',
        id: 12,
        method: 'tools/call',
        params: { name: 'get_article', arguments: { slug: 'mcp-test-article' } },
      },
      TEST_ENV,
      TEST_ACTOR,
    );
    expect(parseToolPayload(getRes).data.title).toBe('MCP Test Article');

    const listRes = await handleAdminJsonRpc(
      {
        jsonrpc: '2.0',
        id: 13,
        method: 'tools/call',
        params: { name: 'list_articles', arguments: { category: 'academics' } },
      },
      TEST_ENV,
      TEST_ACTOR,
    );
    expect(Array.isArray(parseToolPayload(listRes).data)).toBe(true);

    const delRes = await handleAdminJsonRpc(
      {
        jsonrpc: '2.0',
        id: 14,
        method: 'tools/call',
        params: { name: 'delete_article', arguments: { slug: 'mcp-test-article' } },
      },
      TEST_ENV,
      TEST_ACTOR,
    );
    expect(parseToolPayload(delRes).data.deleted).toBe(true);
  });

  test('runs calendar metadata and event CRUD tools', async () => {
    const metaRes = await handleAdminJsonRpc(
      {
        jsonrpc: '2.0',
        id: 20,
        method: 'tools/call',
        params: {
          name: 'update_calendar_meta',
          arguments: {
            academicYear: 'AY 2026-2027',
            sourceLabel: 'BulSU Registrar',
            sourceUrl: 'https://bulsu.edu.ph/calendar',
            presidentialNote: 'Subject to change.',
          },
        },
      },
      TEST_ENV,
      TEST_ACTOR,
    );
    expect(parseToolPayload(metaRes).isError).toBe(false);

    const evtRes = await handleAdminJsonRpc(
      {
        jsonrpc: '2.0',
        id: 21,
        method: 'tools/call',
        params: {
          name: 'upsert_calendar_event',
          arguments: {
            id: 'mcp-evt-1',
            month: '2026-09',
            monthLabel: 'September 2026',
            dateText: '15',
            title: 'MCP Foundation Event',
            category: 'undergraduate',
          },
        },
      },
      TEST_ENV,
      TEST_ACTOR,
    );
    expect(parseToolPayload(evtRes).isError).toBe(false);

    const calRes = await handleAdminJsonRpc(
      {
        jsonrpc: '2.0',
        id: 22,
        method: 'tools/call',
        params: { name: 'get_calendar', arguments: { month: '2026-09', q: 'Foundation' } },
      },
      TEST_ENV,
      TEST_ACTOR,
    );
    const cal = parseToolPayload(calRes);
    expect((cal.data.events as Array<{ id: string }>).length).toBe(1);

    const delRes = await handleAdminJsonRpc(
      {
        jsonrpc: '2.0',
        id: 23,
        method: 'tools/call',
        params: { name: 'delete_calendar_event', arguments: { id: 'mcp-evt-1' } },
      },
      TEST_ENV,
      TEST_ACTOR,
    );
    expect(parseToolPayload(delRes).data.deleted).toBe(true);
  });

  test('preserves entrance kind when existing markers are moved', async () => {
    const id = await upsertMapGate({ name: 'Main entrance', x: 10, y: 20, kind: 'building-entrance' }, TEST_ACTOR, TEST_ENV);
    await upsertMapGate({ id, name: 'Main entrance', x: 15, y: 25 }, TEST_ACTOR, TEST_ENV);
    const db = await getDb(TEST_ENV);
    const [entrance] = await db.select().from(mapGates).where(eq(mapGates.id, id));
    expect(entrance?.kind).toBe('building-entrance');
    expect(entrance?.x).toBe(15);
    const gateId = await upsertMapGate({ name: 'Gate', x: 1, y: 2 }, TEST_ACTOR, TEST_ENV);
    const [gate] = await db.select().from(mapGates).where(eq(mapGates.id, gateId));
    expect(gate?.kind).toBe('gate');
  });

  test('runs campus map CRUD tools and records audit logs', async () => {
    const bldgRes = await handleAdminJsonRpc(
      {
        jsonrpc: '2.0',
        id: 30,
        method: 'tools/call',
        params: {
          name: 'create_map_building',
          arguments: {
            id: 'mcp-hall',
            name: 'MCP Hall',
            shortLabel: 'MCP',
            interactive: true,
            floors: 3,
            summary: 'Test building.',
            svgPath: 'M 10 10 L 50 10 L 50 50 L 10 50 Z',
            centerX: 30,
            centerY: 30,
          },
        },
      },
      TEST_ENV,
      TEST_ACTOR,
    );
    expect(parseToolPayload(bldgRes).isError).toBe(false);

    const db = await getDb(TEST_ENV);
    await db.insert(mapLocations).values({
      id: 'legacy-location', buildingId: 'mcp-hall', name: 'Rooms 1–2',
      category: 'classrooms', keywordsJson: '[]', sortOrder: 0,
    });
    const legacyUpdate = await handleAdminJsonRpc({
      jsonrpc: '2.0', id: 35, method: 'tools/call',
      params: { name: 'upsert_map_location', arguments: {
        buildingId: 'mcp-hall', locationId: 'legacy-location', name: 'Room 1', category: 'classrooms',
      } },
    }, TEST_ENV, TEST_ACTOR);
    expect(parseToolPayload(legacyUpdate).data.id).toBe('legacy-location');
    expect((await db.select().from(mapLocations)).filter((row) => row.id.includes('legacy-location')).map((row) => row.name)).toEqual(['Room 1']);
    await db.insert(mapLocations).values({
      id: 'mcp-hall::legacy-location', buildingId: 'mcp-hall', name: 'Another room',
      category: 'classrooms', keywordsJson: '[]', sortOrder: 1,
    });
    const ambiguousDelete = await handleAdminJsonRpc({
      jsonrpc: '2.0', id: 37, method: 'tools/call',
      params: { name: 'delete_map_location', arguments: { buildingId: 'mcp-hall', locationId: 'legacy-location' } },
    }, TEST_ENV, TEST_ACTOR);
    expect(parseToolPayload(ambiguousDelete).isError).toBe(true);
    await db.delete(mapLocations).where(eq(mapLocations.id, 'mcp-hall::legacy-location'));
    const legacyDelete = await handleAdminJsonRpc({
      jsonrpc: '2.0', id: 36, method: 'tools/call',
      params: { name: 'delete_map_location', arguments: { buildingId: 'mcp-hall', locationId: 'legacy-location' } },
    }, TEST_ENV, TEST_ACTOR);
    expect(parseToolPayload(legacyDelete).isError).toBe(false);

    const locRes = await handleAdminJsonRpc(
      {
        jsonrpc: '2.0',
        id: 31,
        method: 'tools/call',
        params: {
          name: 'upsert_map_location',
          arguments: {
            buildingId: 'mcp-hall',
            locationId: 'dean-office',
            name: 'Dean Office',
            floor: '1st Floor',
            category: 'offices',
          },
        },
      },
      TEST_ENV,
      TEST_ACTOR,
    );
    expect(parseToolPayload(locRes).isError).toBe(false);

    const mapRes = await handleAdminJsonRpc(
      {
        jsonrpc: '2.0',
        id: 32,
        method: 'tools/call',
        params: { name: 'get_campus_map', arguments: { buildingId: 'mcp-hall' } },
      },
      TEST_ENV,
      TEST_ACTOR,
    );
    expect(parseToolPayload(mapRes).data.name).toBe('MCP Hall');

    await handleAdminJsonRpc(
      {
        jsonrpc: '2.0',
        id: 33,
        method: 'tools/call',
        params: {
          name: 'delete_map_location',
          arguments: { buildingId: 'mcp-hall', locationId: 'dean-office' },
        },
      },
      TEST_ENV,
      TEST_ACTOR,
    );
    await handleAdminJsonRpc(
      {
        jsonrpc: '2.0',
        id: 34,
        method: 'tools/call',
        params: { name: 'delete_map_building', arguments: { id: 'mcp-hall' } },
      },
      TEST_ENV,
      TEST_ACTOR,
    );

    const overviewRes = await handleAdminJsonRpc(
      {
        jsonrpc: '2.0',
        id: 35,
        method: 'tools/call',
        params: { name: 'get_admin_overview', arguments: {} },
      },
      TEST_ENV,
      TEST_ACTOR,
    );
    const overview = parseToolPayload(overviewRes);
    const logs = overview.data.logs as Array<{ actorLogin: string }>;
    expect(logs.some((l) => l.actorLogin === TEST_ACTOR)).toBe(true);
  });
});
