import { error, json } from '@sveltejs/kit';
import { domainLabels, type Domain } from '#lib/cross-feature';
import { getDb } from '#lib/server/db';
import { initializeRelationships } from '#lib/server/managed-relationships';
import { inspectRelationships } from '#lib/server/relationship-impact';
import { resourceKey } from '#lib/server/relationship-catalog';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, platform }) => {
  const domain = url.searchParams.get('domain') ?? '';
  const id = url.searchParams.get('id') ?? '';
  if (!Object.hasOwn(domainLabels, domain) || !id) error(400, 'A resource is required.');
  const db = await getDb(platform?.env);
  await initializeRelationships(db);
  const { resources, references } = await inspectRelationships(db, url.origin);
  const key = resourceKey({ domain: domain as Domain, id });
  const indexed = new Map(resources.map((item) => [resourceKey(item), item]));
  const target = indexed.get(key);
  if (!target) error(404, 'Resource no longer exists.');
  const included = (ref: { domain: Domain; id: string }) =>
    resourceKey(ref) === key || (domain === 'map' && ref.domain === 'map' && ref.id.startsWith(id + '::'));
  const changing = url.searchParams.get('change') === 'applicability';
  const affected = references.filter(({ target, owner }) => (included(target) && !included(owner)) || (changing && included(owner)))
    .map(({ owner, target, kind }) => {
      const other = included(owner) ? target : owner;
      return { name: indexed.get(resourceKey(other))?.title ?? other.id, domain: domainLabels[other.domain], kind };
    });
  return json({ name: target.title, affected });
};
