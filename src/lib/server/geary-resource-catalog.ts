import { canonicalEntityCatalog } from '#lib/server/directories/entity-catalog';
import { sql } from 'drizzle-orm';
import type { GearyDb } from '#lib/server/db';
import { CALENDAR_CATEGORY_MAP, type CalendarCategory } from '#lib/calendar-types';
import type { Domain, GearyResource, ResourceRef } from '#lib/geary-resources';

export type ReadDb = Pick<GearyDb, 'all'>;
type ResourceRow = {
  domain: Domain; id: string; title: string; parent: string; detail: string;
  campus: string; cycle: string; audience: string; available: number; sections: string;
};

const catalog = sql`
  select 'guide' domain, a.slug id, a.title, '' parent, a.category detail, '' campus, '' cycle, '' audience,
    not exists (select 1 from documents where legacy_article_slug=a.slug)
      and not exists (select 1 from directory_collections where legacy_article_slug=a.slug) available,
    a.headings_json sections
    from articles a
  union all select 'document', slug, name, '', category, '', '', '', 1, '[]' from documents
  union all select 'directory', slug, title, '', 'Collection', '', '', '', 1, '[]' from directory_collections where slug != 'university-documents'
  union all select 'directory', r.id, json_extract(r.data_json,'$.name'), c.slug, c.title,
    coalesce(json_extract(r.data_json,'$.campus'),''), '', '', 1, '[]'
    from directory_records r join directory_collections c on c.slug=r.directory_slug
  union all select 'directory', e.collection_slug || ':' ||
      case when e.kind in ('park','gate','walkway') then e.kind || ':' || e.record_id else e.record_id end,
    e.name,e.collection_slug,c.title,'','','',e.available,'[]'
    from (${canonicalEntityCatalog}) e join directory_collections c on c.slug=e.collection_slug
    where e.kind not in ('guide','record','document')
  union all select 'map', id, name, '', case when id like 'campus2-%' then 'Campus 2 building' else 'Building' end, 'Main Campus', '', '', interactive, '[]' from map_buildings
  union all select 'map', l.id, l.name, b.id, b.name || coalesce(' · ' || l.floor,''), 'Main Campus', '', '',
    b.interactive, '[]' from map_locations l join map_buildings b on b.id=l.building_id
  union all select 'calendar', e.id, e.title, e.month, e.month_label || ' · ' || e.date_text, '',
    coalesce(e.academic_cycle, (select academic_year from calendar_meta limit 1), 'AY 2026–2027'),
    e.category, e.lifecycle='active', '[]' from calendar_events e
`;

export function resourceKey(ref: ResourceRef) {
  return `${ref.domain}:${ref.id}`;
}

const withQuery = (path: string, query: Record<string, string>) => path + '?' + new URLSearchParams(query);

function resource(row: ResourceRow): GearyResource {
  let href: string;
  switch (row.domain) {
    case 'guide':
      href = '/guides/' + encodeURIComponent(row.id);
      break;
    case 'document':
      href = '/documents/' + encodeURIComponent(row.id);
      break;
    case 'directory':
      href = '/directories/' + encodeURIComponent(row.parent || row.id);
      if (row.parent) {
        const record = row.id.slice(row.parent.length + 1);
        href = withQuery(href, { record });
      }
      break;
    case 'map': {
      const query: Record<string, string> = { building: row.parent || row.id };
      if (row.parent) query.location = row.id.slice(row.parent.length + 2);
      href = withQuery('/map', query);
      break;
    }
    case 'calendar':
      href = withQuery('/calendar', { month: row.parent, event: row.id });
      break;
  }
  return {
    domain: row.domain, id: row.id, title: row.title || row.id, href,
    detail: row.detail, campus: row.campus, cycle: row.cycle,
    audienceLabel: CALENDAR_CATEGORY_MAP[row.audience as CalendarCategory]?.label ?? row.audience,
    available: Boolean(row.available),
    sections: (JSON.parse(row.sections) as { slug: string }[]).map((heading) => heading.slug),
  };
}

export async function readResources(db: ReadDb, refs: readonly ResourceRef[]) {
  if (!refs.length) return [];
  const byDomain = new Map<Domain, Set<string>>();
  for (const ref of refs) {
    if (!byDomain.has(ref.domain)) byDomain.set(ref.domain, new Set());
    byDomain.get(ref.domain)!.add(ref.id);
  }
  const where = sql.join([...byDomain].map(([domain, ids]) =>
    sql`(domain=${domain} and id in (select value from json_each(${JSON.stringify([...ids])})))`), sql` or `);
  const rows = await db.all<ResourceRow>(sql`select * from (${catalog}) where ${where}`);
  return rows.map(resource);
}

export async function searchGearyResources(db: ReadDb, domain: Domain, query: string, exclude: string) {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
  const searchable = sql`lower(title || ' ' || campus || ' ' || detail || ' ' || cycle || ' ' || audience)`;
  const matches = sql.join(tokens.map((token) => sql` and instr(${searchable}, ${token}) > 0`), sql` `);
  const rows = await db.all<ResourceRow>(sql`
    select * from (${catalog}) where domain = ${domain} and available and id != ${exclude}${matches}
    order by title collate nocase, id limit 40
  `);
  return rows.map(resource);
}
