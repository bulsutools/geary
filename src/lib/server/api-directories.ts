import { cellText, toDirectoryRow, type DirectoryCell, type DirectoryColumn, type DirectoryRow } from '#lib/directory-columns';
import type { DirectoryLink, DirectorySource } from '#lib/directory-schema';
import { buildWeakEtag, MAX_API_QUERY_LENGTH } from '#lib/server/api';
import type { DirectoryApiMeta, DirectoryWithLayout } from '#lib/server/repositories/directories';

export { buildWeakEtag };

export type ApiFieldType = 'string' | 'number' | 'boolean' | 'enum' | 'date' | 'url' | 'contact_map';

export interface ApiContactMap {
  email: string | null;
  phone: string | null;
  facebook: string | null;
  website: string | null;
  other: Array<{ label: string; url: string }>;
}

export interface ApiDirectoryField {
  key: string;
  label: string;
  type: ApiFieldType;
  searchable: boolean;
  filterable: boolean;
  options?: string[];
}

export interface ApiDirectoryEntry {
  id: string;
  name: string;
  subtitle: string | null;
  aliases: string[];
  [key: string]: unknown;
}

export interface ApiDirectorySummary {
  slug: string;
  title: string;
  description: string;
  icon: string;
  entryCount: number;
  lastUpdated: string;
  verifiedAt: string | null;
  source: DirectorySource | null;
  filterableFields: string[];
  links: {
    self: string;
    schema: string;
    entries: string;
    web: string;
  };
}

export interface ApiDirectorySchemaResponse {
  slug: string;
  title: string;
  lastUpdated: string;
  schema: {
    fields: ApiDirectoryField[];
  };
}

export interface ApiDirectoryDetail {
  slug: string;
  title: string;
  description: string;
  icon: string;
  entryCount: number;
  totalCount: number;
  limit: number;
  offset: number;
  lastUpdated: string;
  verifiedAt: string | null;
  sources: DirectorySource[];
  notes: string | null;
  schema: {
    fields: ApiDirectoryField[];
  };
  entries: ApiDirectoryEntry[];
}

export const DEFAULT_ENTRIES_LIMIT = 500;
export const MAX_ENTRIES_LIMIT = 500;

/** Published directories default to apiExposed: true unless explicitly opted out. */
export function isDirectoryApiExposed(directory: (DirectoryWithLayout | DirectoryApiMeta) & { apiExposed?: boolean }): boolean {
  return directory.apiExposed !== false;
}

export function serializeDirectoryMetaSummary(meta: DirectoryApiMeta): ApiDirectorySummary {
  const encodedSlug = encodeURIComponent(meta.slug);
  return {
    slug: meta.slug,
    title: meta.title,
    description: meta.description,
    icon: meta.icon,
    entryCount: meta.recordCount,
    lastUpdated: isoDate(meta.updatedDate),
    verifiedAt: null,
    source: meta.sources[0] ?? null,
    filterableFields: meta.columns.filter((c) => c.filter && c.type !== 'name' && c.type !== 'links').map((c) => c.key),
    links: {
      self: `/api/v1/directories/${encodedSlug}`,
      schema: `/api/v1/directories/${encodedSlug}/schema`,
      entries: `/api/v1/directories/${encodedSlug}/entries`,
      web: `/directories/${encodedSlug}`,
    },
  };
}

function normalizeContactMap(links: DirectoryLink[]): ApiContactMap {
  const map: ApiContactMap = {
    email: null,
    phone: null,
    facebook: null,
    website: null,
    other: [],
  };

  for (const link of links) {
    const rawUrl = link.url.trim();
    if (!rawUrl) continue;
    if (link.kind === 'email' || rawUrl.toLowerCase().startsWith('mailto:')) {
      const value = rawUrl.replace(/^mailto:/i, '').trim() || link.label.trim();
      if (value && !map.email) map.email = value;
      else if (value) map.other.push({ label: link.label, url: rawUrl });
    } else if (link.kind === 'phone' || rawUrl.toLowerCase().startsWith('tel:')) {
      const value = link.label.trim() || rawUrl.replace(/^tel:/i, '').trim();
      if (value && !map.phone) map.phone = value;
      else if (value) map.other.push({ label: link.label, url: rawUrl });
    } else if (link.kind === 'facebook') {
      if (!map.facebook) map.facebook = rawUrl;
      else map.other.push({ label: link.label, url: rawUrl });
    } else if (link.kind === 'website') {
      if (!map.website) map.website = rawUrl;
      else map.other.push({ label: link.label, url: rawUrl });
    } else {
      map.other.push({ label: link.label, url: rawUrl });
    }
  }

  return map;
}

function isPublicRecord(record: DirectoryWithLayout['records'][number]): boolean {
  return record.status !== 'inactive';
}

function publicRows(directory: DirectoryWithLayout): DirectoryRow[] {
  return directory.records.filter(isPublicRecord).map(toDirectoryRow);
}

function serializeCellValue(column: DirectoryColumn, value: DirectoryCell | undefined): unknown {
  if (column.type === 'links') {
    return normalizeContactMap(Array.isArray(value) ? value : []);
  }
  if (column.type === 'checkbox') {
    return Boolean(value);
  }
  if (column.type === 'category-college') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return typeof value === 'string' && value.trim() ? value.trim() : null;
    }
    if (value.kind === 'category') return value.value.trim() || null;
    return value.name && value.abbr && value.abbr !== value.name
      ? `${value.name} (${value.abbr})`
      : value.name || value.abbr || null;
  }
  if (typeof value === 'string') {
    return value.trim() || null;
  }
  return value ? cellText(value) || null : null;
}

function facetKeyValue(column: DirectoryColumn, row: DirectoryRow): string | null {
  const value = row.values[column.key];
  if (column.type === 'checkbox') return value ? 'true' : 'false';
  if (column.type === 'category-college') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    if (value.kind === 'category') return value.value.trim() || null;
    return value.abbr.trim() || value.name.trim() || null;
  }
  const text = cellText(value).trim();
  return text || null;
}

function buildFields(directory: DirectoryWithLayout, rows: readonly DirectoryRow[]): ApiDirectoryField[] {
  const fields: ApiDirectoryField[] = [];
  const hasSubtitles = rows.some((row) => row.subtitle.trim().length > 0);
  const hasAliases = rows.some((row) => row.aliases.length > 0);

  for (const column of directory.columns) {
    if (column.type === 'name') {
      fields.push({
        key: 'name',
        label: column.label,
        type: 'string',
        searchable: true,
        filterable: false,
      });
      if (hasSubtitles) {
        fields.push({
          key: 'subtitle',
          label: 'Subtitle',
          type: 'string',
          searchable: true,
          filterable: false,
        });
      }
      if (hasAliases) {
        fields.push({
          key: 'aliases',
          label: 'Aliases',
          type: 'string',
          searchable: true,
          filterable: false,
        });
      }
      continue;
    }

    if (column.type === 'links') {
      fields.push({
        key: column.key,
        label: column.label,
        type: 'contact_map',
        searchable: false,
        filterable: false,
      });
      continue;
    }

    if (column.type === 'checkbox') {
      fields.push({
        key: column.key,
        label: column.label,
        type: 'boolean',
        searchable: false,
        filterable: column.filter,
        ...(column.filter ? { options: ['true', 'false'] } : {}),
      });
      continue;
    }

    const options = column.filter
      ? [...new Set(rows.map((row) => facetKeyValue(column, row)).filter((v): v is string => Boolean(v)))].sort((a, b) =>
          a.localeCompare(b),
        )
      : undefined;

    fields.push({
      key: column.key,
      label: column.label,
      type: column.filter ? 'enum' : 'string',
      searchable: true,
      filterable: column.filter,
      ...(options && options.length > 0 ? { options } : {}),
    });
  }

  return fields;
}

function toApiEntry(directory: DirectoryWithLayout, row: DirectoryRow): ApiDirectoryEntry {
  const entry: ApiDirectoryEntry = {
    id: row.id,
    name: row.name,
    subtitle: row.subtitle.trim() || null,
    aliases: row.aliases,
  };

  for (const column of directory.columns) {
    if (column.type === 'name') continue;
    entry[column.key] = serializeCellValue(column, row.values[column.key]);
  }

  return entry;
}

function isoDate(date: Date): string {
  const parsed = date instanceof Date ? date : new Date(date);
  return Number.isNaN(parsed.getTime()) ? new Date(0).toISOString().slice(0, 10) : parsed.toISOString().slice(0, 10);
}

export function serializeDirectorySummary(directory: DirectoryWithLayout): ApiDirectorySummary {
  const rows = publicRows(directory);
  const fields = buildFields(directory, rows);
  const encodedSlug = encodeURIComponent(directory.slug);
  return {
    slug: directory.slug,
    title: directory.title,
    description: directory.description,
    icon: directory.icon,
    entryCount: rows.length,
    lastUpdated: isoDate(directory.updatedDate),
    verifiedAt: null,
    source: directory.sources[0] ?? null,
    filterableFields: fields.filter((f) => f.filterable).map((f) => f.key),
    links: {
      self: `/api/v1/directories/${encodedSlug}`,
      schema: `/api/v1/directories/${encodedSlug}/schema`,
      entries: `/api/v1/directories/${encodedSlug}/entries`,
      web: `/directories/${encodedSlug}`,
    },
  };
}

export function serializeDirectorySchema(directory: DirectoryWithLayout): ApiDirectorySchemaResponse {
  const rows = publicRows(directory);
  return {
    slug: directory.slug,
    title: directory.title,
    lastUpdated: isoDate(directory.updatedDate),
    schema: {
      fields: buildFields(directory, rows),
    },
  };
}

export interface DirectoryQueryOptions {
  q?: string;
  facets?: Record<string, string>;
  fields?: string[];
  limit?: number;
  offset?: number;
}

export function parseDirectoryQueryParams(
  url: URL,
  directory: DirectoryWithLayout,
): { ok: true; options: DirectoryQueryOptions } | { ok: false; error: string } {
  const q = url.searchParams.get('q')?.trim() ?? '';
  if (q.length > MAX_API_QUERY_LENGTH) {
    return { ok: false, error: `Search query too long (max ${MAX_API_QUERY_LENGTH} characters).` };
  }
  const limitRaw = url.searchParams.get('limit')?.trim();
  const offsetRaw = url.searchParams.get('offset')?.trim();

  let limit = DEFAULT_ENTRIES_LIMIT;
  if (limitRaw !== undefined && limitRaw !== '') {
    const parsed = Number(limitRaw);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_ENTRIES_LIMIT) {
      return { ok: false, error: `Invalid limit: must be an integer between 1 and ${MAX_ENTRIES_LIMIT}.` };
    }
    limit = parsed;
  }

  let offset = 0;
  if (offsetRaw !== undefined && offsetRaw !== '') {
    const parsed = Number(offsetRaw);
    if (!Number.isInteger(parsed) || parsed < 0) {
      return { ok: false, error: 'Invalid offset: must be a non-negative integer.' };
    }
    offset = parsed;
  }

  const fieldsRaw = url.searchParams.get('fields')?.trim() ?? '';
  let fields: string[] | undefined;
  if (fieldsRaw) {
    const allowedKeys = new Set(['id', 'name', 'subtitle', 'aliases', ...directory.columns.map((c) => c.key)]);
    const requested = fieldsRaw.split(',').map((s) => s.trim()).filter(Boolean);
    for (const key of requested) {
      if (!allowedKeys.has(key)) {
        return { ok: false, error: `Unknown field: ${key}` };
      }
    }
    if (requested.length > 0) fields = [...new Set(requested)];
  }

  const filterableColumns = new Map(directory.columns.filter((c) => c.filter).map((c) => [c.key, c]));
  const facets: Record<string, string> = {};
  for (const [key, value] of url.searchParams.entries()) {
    if (key === 'q' || key === 'limit' || key === 'offset' || key === 'fields') continue;
    const column = filterableColumns.get(key);
    if (!column) {
      return { ok: false, error: `Unsupported filter parameter: ${key}` };
    }
    const trimmed = value.trim();
    if (trimmed) facets[key] = trimmed;
  }

  return { ok: true, options: { q, facets, fields, limit, offset } };
}

export function serializeDirectoryDetail(
  directory: DirectoryWithLayout,
  options: DirectoryQueryOptions = {},
): ApiDirectoryDetail {
  const allRows = publicRows(directory);
  const fields = buildFields(directory, allRows);
  const filterableColumns = new Map(directory.columns.filter((c) => c.filter).map((c) => [c.key, c]));

  let filteredRows = allRows;

  // Apply dynamic facet filters
  const facets = options.facets ?? {};
  for (const [key, expected] of Object.entries(facets)) {
    const column = filterableColumns.get(key);
    if (!column) continue;
    const needle = expected.toLowerCase();
    filteredRows = filteredRows.filter((row) => {
      const value = facetKeyValue(column, row);
      if (value && value.toLowerCase() === needle) return true;
      return cellText(row.values[key]).toLowerCase() === needle;
    });
  }

  // Apply literal multi-token search across searchable text
  const query = options.q?.trim().toLowerCase() ?? '';
  if (query) {
    const tokens = query.split(/\s+/).filter(Boolean);
    filteredRows = filteredRows.filter((row) => {
      const haystack = [
        row.name,
        row.subtitle,
        ...row.aliases,
        ...directory.columns
          .filter((c) => c.type !== 'name' && c.type !== 'links')
          .map((c) => cellText(row.values[c.key])),
      ]
        .join(' ')
        .toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });
  }

  const totalCount = filteredRows.length;
  const limit = options.limit ?? DEFAULT_ENTRIES_LIMIT;
  const offset = options.offset ?? 0;
  const pagedRows = filteredRows.slice(offset, offset + limit);

  let entries = pagedRows.map((row) => toApiEntry(directory, row));
  if (options.fields && options.fields.length > 0) {
    const keep = new Set(options.fields);
    entries = entries.map((entry) => {
      const projected: ApiDirectoryEntry = { id: entry.id, name: entry.name, subtitle: entry.subtitle, aliases: entry.aliases };
      for (const k of Object.keys(projected)) {
        if (!keep.has(k)) delete projected[k];
      }
      for (const [k, v] of Object.entries(entry)) {
        if (keep.has(k)) projected[k] = v;
      }
      return projected;
    });
  }

  return {
    slug: directory.slug,
    title: directory.title,
    description: directory.description,
    icon: directory.icon,
    entryCount: entries.length,
    totalCount,
    limit,
    offset,
    lastUpdated: isoDate(directory.updatedDate),
    verifiedAt: null,
    sources: directory.sources,
    notes: directory.notes.trim() || null,
    schema: { fields },
    entries,
  };
}
