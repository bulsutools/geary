/**
 * Geary Local Admin MCP Server (stdio, JSON-RPC 2.0).
 *
 * Wraps `src/lib/server/repositories/admin.ts` and read repositories over stdin/stdout
 * using `.env` / `.env.local` Turso credentials (no new dependencies).
 *
 * Usage:
 *   bun scripts/mcp-admin.ts
 */

import {
  createMapBuilding,
  deleteArticle,
  deleteCalendarEvent,
  deleteMapBuilding,
  deleteMapCollege,
  deleteMapGate,
  deleteMapLocation,
  deleteMapPark,
  getAdminOverview,
  updateCalendarMeta,
  updateMapBuilding,
  updateMapConfigPaths,
  upsertArticle,
  upsertCalendarEvent,
  upsertMapCollege,
  upsertMapGate,
  upsertMapLocation,
  upsertMapPark,
  type AdminRuntimeEnv,
} from '../src/lib/server/repositories/admin';
import { eq } from 'drizzle-orm';
import { directoryColumnsSchema } from '../src/lib/directory-columns';
import { invalidatePublicCaches } from '../src/lib/server/cache-purge';
import { getDb } from '../src/lib/server/db';
import { adminAuditLogs, directoryCollections, directoryRecords } from '../src/lib/server/db/schema';
import { loadDirectoryBySlugFromDb } from '../src/lib/server/repositories/directories';
import { loadAllArticles, loadArticleBySlug } from '../src/lib/server/repositories/articles';
import { loadCalendarDataset } from '../src/lib/server/repositories/calendar';
import { loadBuildingById, loadMapDataset } from '../src/lib/server/repositories/map';

const PROTOCOL_VERSION = '2025-06-18';
const SUPPORTED_PROTOCOL_VERSIONS = new Set([
  '2025-06-18',
  '2025-03-26',
  '2024-11-05',
]);
const SERVER_INFO = { name: 'geary-mcp-admin', version: '0.1.0' };

function rpcError(id: unknown, code: number, message: string) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } };
}

function rpcResult(id: unknown, result: unknown) {
  return { jsonrpc: '2.0', id, result };
}

function toolResult(data: unknown, isError = false) {
  return {
    content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    ...(isError ? { isError: true } : {}),
  };
}

function toolError(message: string) {
  return toolResult({ error: message }, true);
}

export const ADMIN_TOOL_DEFINITIONS = [
  {
    name: 'get_admin_overview',
    description: 'Get counts for articles, calendar events, map buildings/locations/colleges/parks/gates, admin users, and recent audit logs.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'list_articles',
    description: 'List articles from Turso (slug, title, category, updatedDate, preview). Optionally filter by category slug.',
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string', description: 'Optional category slug filter.' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_article',
    description: 'Get a single article by slug including full Markdown body, frontmatter metadata, headings, and sources.',
    inputSchema: {
      type: 'object',
      properties: { slug: { type: 'string' } },
      required: ['slug'],
      additionalProperties: false,
    },
  },
  {
    name: 'upsert_article',
    description: 'Create or update an article in Turso with Zod validation, Markdown compilation, audit logging, and public cache invalidation.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string' },
        title: { type: 'string' },
        category: { type: 'string' },
        categoryIcon: { type: 'string' },
        updatedDate: { type: 'string', description: 'YYYY-MM-DD (defaults to today UTC).' },
        source: { type: 'string' },
        sourceUrl: { type: 'string' },
        sources: {
          type: 'array',
          items: {
            type: 'object',
            properties: { label: { type: 'string' }, url: { type: 'string' } },
            required: ['label'],
          },
        },
        body: { type: 'string' },
        isNew: { type: 'boolean' },
      },
      required: ['slug', 'title', 'category', 'body'],
      additionalProperties: false,
    },
  },
  {
    name: 'delete_article',
    description: 'Delete an article by slug, record an audit log, and invalidate public caches.',
    inputSchema: {
      type: 'object',
      properties: { slug: { type: 'string' } },
      required: ['slug'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_calendar',
    description: 'Get AY academic calendar metadata, categories, and events (optionally filtered by category, month YYYY-MM, or search query q).',
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string' },
        month: { type: 'string', description: 'YYYY-MM' },
        q: { type: 'string' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'update_calendar_meta',
    description: 'Update academic calendar metadata (academicYear, sourceLabel, sourceUrl, presidentialNote).',
    inputSchema: {
      type: 'object',
      properties: {
        academicYear: { type: 'string' },
        sourceLabel: { type: 'string' },
        sourceUrl: { type: 'string' },
        presidentialNote: { type: 'string' },
      },
      required: ['academicYear', 'sourceLabel', 'sourceUrl', 'presidentialNote'],
      additionalProperties: false,
    },
  },
  {
    name: 'upsert_calendar_event',
    description: 'Create or update an academic calendar event.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        month: { type: 'string', description: 'YYYY-MM' },
        monthLabel: { type: 'string' },
        dateText: { type: 'string' },
        title: { type: 'string' },
        category: { type: 'string' },
        subjectToPresidentialChange: { type: 'boolean' },
      },
      required: ['id', 'month', 'monthLabel', 'dateText', 'title', 'category'],
      additionalProperties: false,
    },
  },
  {
    name: 'delete_calendar_event',
    description: 'Delete an academic calendar event by ID.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_campus_map',
    description: 'Get the full BulSU campus map dataset (config, paths, parks, gates, buildings, colleges, and locations).',
    inputSchema: {
      type: 'object',
      properties: {
        buildingId: { type: 'string', description: 'Optional single building ID to fetch.' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'create_map_building',
    description: 'Create a new campus map building with SVG path and coordinates.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        shortLabel: { type: 'string' },
        interactive: { type: 'boolean' },
        floors: { type: ['integer', 'null'] },
        summary: { type: 'string' },
        svgPath: { type: 'string' },
        centerX: { type: 'number' },
        centerY: { type: 'number' },
      },
      required: ['id', 'name', 'shortLabel', 'interactive', 'floors', 'summary', 'svgPath', 'centerX', 'centerY'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_map_building',
    description: 'Update an existing campus map building.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        shortLabel: { type: 'string' },
        interactive: { type: 'boolean' },
        floors: { type: ['integer', 'null'] },
        summary: { type: 'string' },
        svgPath: { type: 'string' },
        centerX: { type: 'number' },
        centerY: { type: 'number' },
      },
      required: ['id', 'name', 'shortLabel', 'interactive', 'floors', 'summary'],
      additionalProperties: false,
    },
  },
  {
    name: 'delete_map_building',
    description: 'Delete a campus map building by ID.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'upsert_map_location',
    description: 'Create or update an indoor office/location inside a campus building.',
    inputSchema: {
      type: 'object',
      properties: {
        buildingId: { type: 'string' },
        locationId: { type: 'string' },
        name: { type: 'string' },
        floor: { type: 'string' },
        category: { type: 'string' },
        keywords: { type: 'array', items: { type: 'string' } },
        notes: { type: 'string' },
        articleSlug: { type: 'string' },
      },
      required: ['buildingId', 'locationId', 'name', 'category'],
      additionalProperties: false,
    },
  },
  {
    name: 'delete_map_location',
    description: 'Delete an indoor location from a campus building.',
    inputSchema: {
      type: 'object',
      properties: {
        buildingId: { type: 'string' },
        locationId: { type: 'string' },
      },
      required: ['buildingId', 'locationId'],
      additionalProperties: false,
    },
  },
  {
    name: 'upsert_map_college',
    description: 'Create or update a college entry inside a campus building.',
    inputSchema: {
      type: 'object',
      properties: {
        buildingId: { type: 'string' },
        collegeId: { type: 'string' },
        name: { type: 'string' },
        keywords: { type: 'array', items: { type: 'string' } },
      },
      required: ['buildingId', 'collegeId', 'name'],
      additionalProperties: false,
    },
  },
  {
    name: 'delete_map_college',
    description: 'Delete a college entry from a campus building.',
    inputSchema: {
      type: 'object',
      properties: {
        buildingId: { type: 'string' },
        collegeId: { type: 'string' },
      },
      required: ['buildingId', 'collegeId'],
      additionalProperties: false,
    },
  },
  {
    name: 'upsert_map_park',
    description: 'Create or update a campus park SVG polygon.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'integer' },
        name: { type: 'string' },
        svgPath: { type: 'string' },
        centerX: { type: 'number' },
        centerY: { type: 'number' },
      },
      required: ['name', 'svgPath', 'centerX', 'centerY'],
      additionalProperties: false,
    },
  },
  {
    name: 'delete_map_park',
    description: 'Delete a campus park by numeric ID.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'integer' } },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'upsert_map_gate',
    description: 'Create or update a campus gate or building entrance marker.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'integer' },
        kind: { type: 'string', enum: ['gate', 'building-entrance'] },
        name: { type: 'string' },
        x: { type: 'number' },
        y: { type: 'number' },
      },
      required: ['name', 'x', 'y'],
      additionalProperties: false,
    },
  },
  {
    name: 'delete_map_gate',
    description: 'Delete a campus gate by numeric ID.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'integer' } },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_map_config_paths',
    description: 'Update campus map walkway/road SVG paths (main campus and optional campus2Paths).',
    inputSchema: {
      type: 'object',
      properties: {
        paths: { type: 'array', items: { type: 'string' } },
        campus2Paths: { type: 'array', items: { type: 'string' } },
      },
      required: ['paths'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_directory',
    description: 'Get a directory collection by slug including columns and records.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string' },
      },
      required: ['slug'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_directory_columns',
    description: 'Replace the column definitions of a directory collection with Zod validation, audit logging, and cache invalidation.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string' },
        columns: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              key: { type: 'string' },
              label: { type: 'string' },
              type: { type: 'string', enum: ['name', 'text', 'category-college', 'links', 'checkbox'] },
              filter: { type: 'boolean' },
            },
            required: ['key', 'label', 'type'],
          },
        },
        updatedDate: { type: 'string', description: 'YYYY-MM-DD (defaults to today UTC).' },
      },
      required: ['slug', 'columns'],
      additionalProperties: false,
    },
  },
  {
    name: 'bulk_update_directory_record_values',
    description: 'Merge custom column values onto records in a directory collection inside a transaction, with audit logging and cache invalidation.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string' },
        updates: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              recordId: { type: 'string' },
              values: { type: 'object' },
            },
            required: ['recordId', 'values'],
          },
        },
        updatedDate: { type: 'string', description: 'YYYY-MM-DD (defaults to today UTC).' },
      },
      required: ['slug', 'updates'],
      additionalProperties: false,
    },
  },
] as const;

const KNOWN_TOOLS = new Set<string>(ADMIN_TOOL_DEFINITIONS.map((t) => t.name));

async function callAdminTool(
  name: string,
  args: Record<string, unknown>,
  env?: AdminRuntimeEnv,
  actor = process.env.MCP_ADMIN_ACTOR || 'mcp-admin',
) {
  try {
    switch (name) {
      case 'get_admin_overview':
        return toolResult(await getAdminOverview(env));

      case 'list_articles': {
        const all = await loadAllArticles(env);
        const category = typeof args.category === 'string' ? args.category.trim().toLowerCase() : '';
        const filtered = category ? all.filter((a) => a.data.category === category) : all;
        return toolResult(
          filtered.map((a) => ({
            slug: a.slug,
            title: a.data.title,
            category: a.data.category,
            updatedDate: a.data.updatedDate.toISOString().slice(0, 10),
            preview: a.preview,
          })),
        );
      }

      case 'get_article': {
        if (typeof args.slug !== 'string' || !args.slug.trim()) {
          return toolError('"slug" must be a non-empty string.');
        }
        const article = await loadArticleBySlug(args.slug.trim(), env);
        if (!article) return toolError(`Article "${args.slug}" not found.`);
        return toolResult({
          slug: article.slug,
          title: article.data.title,
          category: article.data.category,
          categoryIcon: article.data.categoryIcon,
          updatedDate: article.data.updatedDate.toISOString().slice(0, 10),
          sources: article.data.sources,
          source: article.data.source,
          sourceUrl: article.data.sourceUrl,
          headings: article.headings,
          body: article.body,
        });
      }

      case 'upsert_article': {
        const saved = await upsertArticle(
          {
            slug: String(args.slug ?? ''),
            title: String(args.title ?? ''),
            category: String(args.category ?? ''),
            categoryIcon: typeof args.categoryIcon === 'string' ? args.categoryIcon : undefined,
            updatedDate:
              typeof args.updatedDate === 'string' && args.updatedDate.trim()
                ? args.updatedDate
                : new Date().toISOString().slice(0, 10),
            source: typeof args.source === 'string' ? args.source : undefined,
            sourceUrl: typeof args.sourceUrl === 'string' ? args.sourceUrl : undefined,
            sources: Array.isArray(args.sources)
              ? (args.sources as Array<{ label: string; url?: string }>)
              : undefined,
            body: String(args.body ?? ''),
            isNew: typeof args.isNew === 'boolean' ? args.isNew : undefined,
          },
          actor,
          env,
        );
        return toolResult({
          saved: true,
          slug: saved.slug,
          title: saved.data.title,
          category: saved.data.category,
          updatedDate: saved.data.updatedDate.toISOString().slice(0, 10),
        });
      }

      case 'delete_article': {
        if (typeof args.slug !== 'string' || !args.slug.trim()) {
          return toolError('"slug" must be a non-empty string.');
        }
        await deleteArticle(args.slug.trim(), actor, env);
        return toolResult({ deleted: true, slug: args.slug.trim() });
      }

      case 'get_calendar': {
        const dataset = await loadCalendarDataset(env);
        let events = dataset.events;
        if (typeof args.category === 'string' && args.category.trim()) {
          const cat = args.category.trim().toLowerCase();
          events = events.filter((e) => e.category === cat);
        }
        if (typeof args.month === 'string' && args.month.trim()) {
          const month = args.month.trim();
          events = events.filter((e) => e.month === month);
        }
        if (typeof args.q === 'string' && args.q.trim()) {
          const q = args.q.trim().toLowerCase();
          events = events.filter(
            (e) =>
              e.title.toLowerCase().includes(q) ||
              e.dateText.toLowerCase().includes(q) ||
              e.monthLabel.toLowerCase().includes(q),
          );
        }
        return toolResult({ ...dataset, events });
      }

      case 'update_calendar_meta': {
        await updateCalendarMeta(
          args as Parameters<typeof updateCalendarMeta>[0],
          actor,
          env,
        );
        return toolResult({ updated: true });
      }

      case 'upsert_calendar_event': {
        await upsertCalendarEvent(
          args as Parameters<typeof upsertCalendarEvent>[0],
          actor,
          env,
        );
        return toolResult({ saved: true, id: args.id });
      }

      case 'delete_calendar_event': {
        if (typeof args.id !== 'string' || !args.id.trim()) {
          return toolError('"id" must be a non-empty string.');
        }
        await deleteCalendarEvent(args.id.trim(), actor, env);
        return toolResult({ deleted: true, id: args.id.trim() });
      }

      case 'get_campus_map': {
        if (typeof args.buildingId === 'string' && args.buildingId.trim()) {
          const building = await loadBuildingById(args.buildingId.trim(), env);
          if (!building) return toolError(`Building "${args.buildingId}" not found.`);
          return toolResult(building);
        }
        return toolResult(await loadMapDataset(env));
      }

      case 'create_map_building': {
        await createMapBuilding(args as Parameters<typeof createMapBuilding>[0], actor, env);
        return toolResult({ created: true, id: args.id });
      }

      case 'update_map_building': {
        await updateMapBuilding(args as Parameters<typeof updateMapBuilding>[0], actor, env);
        return toolResult({ updated: true, id: args.id });
      }

      case 'delete_map_building': {
        if (typeof args.id !== 'string' || !args.id.trim()) {
          return toolError('"id" must be a non-empty string.');
        }
        await deleteMapBuilding(args.id.trim(), actor, env);
        return toolResult({ deleted: true, id: args.id.trim() });
      }

      case 'upsert_map_location': {
        await upsertMapLocation(args as Parameters<typeof upsertMapLocation>[0], actor, env);
        return toolResult({ saved: true, id: `${args.buildingId}::${args.locationId}` });
      }

      case 'delete_map_location': {
        if (typeof args.buildingId !== 'string' || typeof args.locationId !== 'string') {
          return toolError('"buildingId" and "locationId" are required.');
        }
        await deleteMapLocation(args.buildingId, args.locationId, actor, env);
        return toolResult({ deleted: true, id: `${args.buildingId}::${args.locationId}` });
      }

      case 'upsert_map_college': {
        await upsertMapCollege(args as Parameters<typeof upsertMapCollege>[0], actor, env);
        return toolResult({ saved: true, id: `${args.buildingId}::${args.collegeId}` });
      }

      case 'delete_map_college': {
        if (typeof args.buildingId !== 'string' || typeof args.collegeId !== 'string') {
          return toolError('"buildingId" and "collegeId" are required.');
        }
        await deleteMapCollege(args.buildingId, args.collegeId, actor, env);
        return toolResult({ deleted: true, id: `${args.buildingId}::${args.collegeId}` });
      }

      case 'upsert_map_park': {
        await upsertMapPark(args as Parameters<typeof upsertMapPark>[0], actor, env);
        return toolResult({ saved: true });
      }

      case 'delete_map_park': {
        if (typeof args.id !== 'number' || !Number.isInteger(args.id)) {
          return toolError('"id" must be an integer.');
        }
        await deleteMapPark(args.id, actor, env);
        return toolResult({ deleted: true, id: args.id });
      }

      case 'upsert_map_gate': {
        await upsertMapGate(args as Parameters<typeof upsertMapGate>[0], actor, env);
        return toolResult({ saved: true });
      }

      case 'delete_map_gate': {
        if (typeof args.id !== 'number' || !Number.isInteger(args.id)) {
          return toolError('"id" must be an integer.');
        }
        await deleteMapGate(args.id, actor, env);
        return toolResult({ deleted: true, id: args.id });
      }

      case 'update_map_config_paths': {
        await updateMapConfigPaths(
          args as Parameters<typeof updateMapConfigPaths>[0],
          actor,
          env,
        );
        return toolResult({ updated: true });
      }

      case 'get_directory': {
        if (typeof args.slug !== 'string' || !args.slug.trim()) {
          return toolError('"slug" must be a non-empty string.');
        }
        const dir = await loadDirectoryBySlugFromDb(args.slug.trim(), env);
        if (!dir) return toolError(`Directory "${args.slug}" not found.`);
        return toolResult({
          slug: dir.slug,
          title: dir.title,
          description: dir.description,
          updatedDate: dir.updatedDate.toISOString().slice(0, 10),
          columns: dir.columns,
          recordCount: dir.records.length,
          records: dir.records,
        });
      }

      case 'update_directory_columns': {
        if (typeof args.slug !== 'string' || !args.slug.trim()) {
          return toolError('"slug" must be a non-empty string.');
        }
        const slug = args.slug.trim();
        const columns = directoryColumnsSchema.parse(args.columns);
        const updatedDate =
          typeof args.updatedDate === 'string' && args.updatedDate.trim()
            ? args.updatedDate.trim()
            : new Date().toISOString().slice(0, 10);
        const db = await getDb(env);
        const [existing] = await db
          .select({ slug: directoryCollections.slug })
          .from(directoryCollections)
          .where(eq(directoryCollections.slug, slug))
          .limit(1);
        if (!existing) return toolError(`Directory "${slug}" not found.`);

        await db
          .update(directoryCollections)
          .set({ columnsJson: JSON.stringify(columns), updatedDate })
          .where(eq(directoryCollections.slug, slug));
        await db.insert(adminAuditLogs).values({
          actorLogin: actor,
          action: 'update',
          entityType: 'directory_collection',
          entityId: slug,
          summary: `Updated columns (${columns.map((c) => c.label).join(', ')})`,
          createdAt: new Date().toISOString(),
        });
        await invalidatePublicCaches(env, { urls: ['/directories', `/directories/${slug}`] });
        return toolResult({ updated: true, slug, columns, updatedDate });
      }

      case 'bulk_update_directory_record_values': {
        if (typeof args.slug !== 'string' || !args.slug.trim()) {
          return toolError('"slug" must be a non-empty string.');
        }
        if (!Array.isArray(args.updates) || args.updates.length === 0) {
          return toolError('"updates" must be a non-empty array.');
        }
        const slug = args.slug.trim();
        const updatedDate =
          typeof args.updatedDate === 'string' && args.updatedDate.trim()
            ? args.updatedDate.trim()
            : new Date().toISOString().slice(0, 10);
        const now = new Date().toISOString();
        const db = await getDb(env);
        const existingRows = await db
          .select({ id: directoryRecords.id, dataJson: directoryRecords.dataJson })
          .from(directoryRecords)
          .where(eq(directoryRecords.directorySlug, slug));
        const byId = new Map<string, { id: string; data: Record<string, unknown> }>();
        for (const row of existingRows) {
          const data = JSON.parse(row.dataJson) as Record<string, unknown>;
          byId.set(row.id, { id: row.id, data });
          if (typeof data.id === 'string') byId.set(data.id, { id: row.id, data });
        }

        let updatedCount = 0;
        await db.transaction(async (tx) => {
          for (const rawUpdate of args.updates as Array<{ recordId?: unknown; values?: unknown }>) {
            const recordId = typeof rawUpdate.recordId === 'string' ? rawUpdate.recordId : '';
            const values =
              rawUpdate.values && typeof rawUpdate.values === 'object' && !Array.isArray(rawUpdate.values)
                ? (rawUpdate.values as Record<string, unknown>)
                : null;
            if (!recordId || !values) continue;
            const target = byId.get(recordId);
            if (!target) continue;
            const prevValues =
              target.data.values && typeof target.data.values === 'object' && !Array.isArray(target.data.values)
                ? (target.data.values as Record<string, unknown>)
                : {};
            const nextData = { ...target.data, values: { ...prevValues, ...values } };
            await tx
              .update(directoryRecords)
              .set({ dataJson: JSON.stringify(nextData), updatedAt: now })
              .where(eq(directoryRecords.id, target.id));
            updatedCount++;
          }
          await tx
            .update(directoryCollections)
            .set({ updatedDate })
            .where(eq(directoryCollections.slug, slug));
          await tx.insert(adminAuditLogs).values({
            actorLogin: actor,
            action: 'update',
            entityType: 'directory_record',
            entityId: slug,
            summary: `Bulk updated values on ${updatedCount} records`,
            createdAt: now,
          });
        });
        await invalidatePublicCaches(env, { urls: ['/directories', `/directories/${slug}`] });
        return toolResult({ updated: true, slug, updatedCount, updatedDate });
      }

      default:
        return toolError(`Unknown tool: ${name}`);
    }
  } catch (err) {
    return toolError(err instanceof Error ? err.message : String(err));
  }
}

export async function handleAdminJsonRpc(
  message: unknown,
  env?: AdminRuntimeEnv,
  actor?: string,
): Promise<unknown | null> {
  if (typeof message !== 'object' || message === null || Array.isArray(message)) {
    return rpcError(null, -32600, 'Invalid Request');
  }
  const hasId = 'id' in message && (message as Record<string, unknown>).id !== undefined;
  const id = hasId ? (message as Record<string, unknown>).id : null;
  if (
    hasId &&
    typeof id !== 'string' &&
    typeof id !== 'number' &&
    id !== null
  ) {
    return rpcError(null, -32600, 'Invalid Request: invalid id');
  }

  const msg = message as Record<string, unknown>;
  if (msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return hasId ? rpcError(id, -32600, 'Invalid Request') : null;
  }

  if (!hasId) return null;

  switch (msg.method) {
    case 'initialize': {
      const params = msg.params as { protocolVersion?: unknown } | undefined;
      const requested = typeof params?.protocolVersion === 'string' ? params.protocolVersion : '';
      return rpcResult(id, {
        protocolVersion: SUPPORTED_PROTOCOL_VERSIONS.has(requested) ? requested : PROTOCOL_VERSION,
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
      });
    }
    case 'ping':
      return rpcResult(id, {});
    case 'tools/list':
      return rpcResult(id, { tools: ADMIN_TOOL_DEFINITIONS });
    case 'tools/call': {
      const params = msg.params as { name?: unknown; arguments?: unknown } | undefined;
      if (typeof params?.name !== 'string') {
        return rpcError(id, -32602, 'Invalid params: "name" is required.');
      }
      const args =
        typeof params.arguments === 'object' && params.arguments !== null
          ? (params.arguments as Record<string, unknown>)
          : {};
      if (!KNOWN_TOOLS.has(params.name)) {
        return rpcError(id, -32602, `Unknown tool: ${params.name}`);
      }
      return rpcResult(id, await callAdminTool(params.name, args, env, actor));
    }
    default:
      if (msg.method.startsWith('notifications/')) return null;
      return rpcError(id, -32601, `Method not found: ${msg.method}`);
  }
}

async function runStdioServer() {
  const decoder = new TextDecoder();
  let buffer = '';

  for await (const chunk of process.stdin) {
    buffer += typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true });
    let newlineIndex: number;
    while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, newlineIndex).trim();
      buffer = buffer.slice(newlineIndex + 1);
      if (!line) continue;

      let parsed: unknown;
      try {
        parsed = JSON.parse(line);
      } catch {
        process.stdout.write(`${JSON.stringify(rpcError(null, -32700, 'Parse error: invalid JSON.'))}\n`);
        continue;
      }

      if (Array.isArray(parsed)) {
        process.stdout.write(`${JSON.stringify(rpcError(null, -32600, 'Batch requests are not supported.'))}\n`);
        continue;
      }

      const response = await handleAdminJsonRpc(parsed);
      if (response !== null) {
        process.stdout.write(`${JSON.stringify(response)}\n`);
      }
    }
  }
}

if (import.meta.main) {
  runStdioServer().catch((err) => {
    console.error('[geary-mcp-admin] Fatal error:', err);
    process.exit(1);
  });
}
