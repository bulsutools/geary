import { error, json } from '@sveltejs/kit';
import { domainLabels, type Domain } from '#lib/geary-resources';
import { getDb } from '#lib/server/db';
import { searchGearyResources } from '#lib/server/geary-resource-catalog';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, platform }) => {
  const domain = url.searchParams.get('domain') ?? '';
  if (!Object.hasOwn(domainLabels, domain)) error(400, 'Select a resource type.');
  const query = (url.searchParams.get('q') ?? '').slice(0, 200);
  const exclude = domain === 'guide' ? (url.searchParams.get('exclude') ?? '').slice(0, 200) : '';
  const db = await getDb(platform?.env);
  return json(await searchGearyResources(db, domain as Domain, query, exclude));
};
