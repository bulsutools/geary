import { error, fail } from '@sveltejs/kit';
import { domainLabels, type Domain } from '#lib/cross-feature';
import { getDb } from '#lib/server/db';
import { initializeRelationships, removeRelationship, saveRelationship } from '#lib/server/managed-relationships';
import { inspectRelationships } from '#lib/server/relationship-impact';
import { resourceKey } from '#lib/server/relationship-catalog';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ platform, url }) => {
  const db = await getDb(platform?.env);
  await initializeRelationships(db);
  const inventory = await inspectRelationships(db, url.origin);
  const domain = url.searchParams.get('domain');
  const id = url.searchParams.get('id');
  const scoped = inventory.resources.find((item) => item.domain === domain && item.id === id);
  if ((domain || id) && !scoped) error(404, 'Resource no longer exists.');
  if (!scoped) return { ...inventory, scoped: null };
  const key = resourceKey(scoped);
  return {
    ...inventory, scoped,
    references: inventory.references.filter((row) => resourceKey(row.owner) === key || resourceKey(row.target) === key
      || (scoped.domain === 'map' && row.target.domain === 'map' && row.target.id.startsWith(scoped.id + '::'))),
    structured: inventory.structured.filter((row) => row.ownerDomain === scoped.domain && row.ownerId === scoped.id),
  };
};

function ownerFrom(form: FormData) {
  const domain = String(form.get('ownerDomain') ?? '');
  const id = String(form.get('ownerId') ?? '');
  if (!Object.hasOwn(domainLabels, domain) || !id) throw new Error('Select an existing resource.');
  return { domain: domain as Domain, id };
}

export const actions: Actions = {
  save: async ({ request, locals, platform }) => {
    const form = await request.formData();
    try {
      await saveRelationship({
        id: String(form.get('relationshipId') || '') || undefined,
        owner: ownerFrom(form),
        target: { domain: String(form.get('targetDomain') ?? ''), id: String(form.get('targetId') ?? '') },
        kind: String(form.get('kind') ?? ''),
        section: String(form.get('section') ?? ''),
        label: String(form.get('label') ?? ''),
        upcoming: form.has('upcoming'),
        review: form.has('review'),
      }, locals.adminUser!.githubLogin, platform?.env);
      return { saved: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Could not save this relationship.' });
    }
  },
  remove: async ({ request, locals, platform }) => {
    const form = await request.formData();
    try {
      await removeRelationship(String(form.get('relationshipId') ?? ''), ownerFrom(form), locals.adminUser!.githubLogin, platform?.env);
      return { saved: true };
    } catch (err) {
      return fail(400, { error: err instanceof Error ? err.message : 'Could not remove this relationship.' });
    }
  },
};
