import { sql, type SQL } from 'drizzle-orm';
import type { GearyDb } from '#lib/server/db';
import type { Domain, IntegrationResource, ResourceRef } from '#lib/cross-feature';

export type ReadDb = Pick<GearyDb, 'all' | 'select'>;
type ResourceRow = {
  domain: Domain; id: string; title: string; parent: string; detail: string;
  campus: string; cycle: string; audience: string; available: number; office: number; sections: string;
};

const catalog = sql`
  select 'guide' domain, a.slug id, a.title, '' parent, a.category detail, '' campus, '' cycle, '' audience,
    not exists (select 1 from documents where legacy_article_slug=a.slug)
      and not exists (select 1 from directory_collections where legacy_article_slug=a.slug) available,
    0 office, a.headings_json sections
    from articles a
  union all select 'document', slug, name, '', category, '', '', '', 1, 0, '[]' from documents
  union all select 'directory', slug, title, '', 'Collection', '', '', '', 1, 0, '[]' from directory_collections
  union all select 'directory', r.id, json_extract(r.data_json,'$.name'), c.slug, c.title,
    coalesce(json_extract(r.data_json,'$.campus'),''), '', '', 1, c.slug='bulsu-offices', '[]'
    from directory_records r join directory_collections c on c.slug=r.directory_slug
  union all select 'map', id, name, '', 'Building', 'Main Campus', '', '', interactive, 0, '[]' from map_buildings
  union all select 'map', l.id, l.name, b.id, b.name || coalesce(' · ' || l.floor,''), 'Main Campus', '', '',
    b.interactive, 0, '[]' from map_locations l join map_buildings b on b.id=l.building_id
  union all select 'calendar', e.id, e.title, e.month, e.month_label || ' · ' || e.date_text, '',
    coalesce(e.academic_cycle, (select academic_year from calendar_meta limit 1), 'AY 2026–2027'),
    e.category, e.lifecycle='active', 0, '[]' from calendar_events e
`;

export function resourceKey(ref: ResourceRef) {
  return `${ref.domain}:${ref.id}`;
}

const withQuery = (path: string, query: Record<string, string>) => path + '?' + new URLSearchParams(query);

function resource(row: ResourceRow): IntegrationResource {
  let href: string;
  let editor: string;
  switch (row.domain) {
    case 'guide':
      href = '/guides/' + encodeURIComponent(row.id);
      editor = '/admin/articles/' + encodeURIComponent(row.id);
      break;
    case 'document':
      href = '/documents/' + encodeURIComponent(row.id);
      editor = '/admin' + href;
      break;
    case 'directory':
      href = '/directories/' + encodeURIComponent(row.parent || row.id);
      editor = '/admin' + href;
      if (row.parent) {
        const record = row.id.slice(row.parent.length + 1);
        href = withQuery(href, { record });
        editor = withQuery(editor, { record });
      }
      break;
    case 'map': {
      const query: Record<string, string> = { building: row.parent || row.id };
      if (row.parent) query.location = row.id.slice(row.parent.length + 2);
      href = withQuery('/map', query);
      editor = withQuery('/admin/map', query);
      break;
    }
    case 'calendar':
      href = withQuery('/calendar', { month: row.parent, event: row.id });
      editor = withQuery('/admin/calendar', { event: row.id });
      break;
  }
  return {
    domain: row.domain, id: row.id, title: row.title || row.id, href, editor,
    detail: row.detail, campus: row.campus, cycle: row.cycle, audience: row.audience,
    available: Boolean(row.available), office: Boolean(row.office),
    sections: (JSON.parse(row.sections) as { slug: string }[]).map((heading) => heading.slug),
  };
}

export async function readResources(db: ReadDb, refs?: readonly ResourceRef[]) {
  if (refs?.length === 0) return [];
  let where: SQL = sql``;
  if (refs) {
    const byDomain = new Map<Domain, Set<string>>();
    for (const ref of refs) {
      if (!byDomain.has(ref.domain)) byDomain.set(ref.domain, new Set());
      byDomain.get(ref.domain)!.add(ref.id);
    }
    where = sql`where ${sql.join([...byDomain].map(([domain, ids]) =>
      sql`(domain=${domain} and id in (select value from json_each(${JSON.stringify([...ids])})))`), sql` or `)}`;
  }
  const rows = await db.all<ResourceRow>(sql`select * from (${catalog}) ${where}`);
  return rows.map(resource);
}
