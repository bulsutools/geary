import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { directoryRelationshipDetails, searchDirectoryEntities } from '#lib/server/directories/entity-catalog';
import { saveDirectoryRelationship, removeDirectoryRelationship } from '#lib/server/directories/relationships';

export const GET: RequestHandler = async ({ locals, url, platform }) => {
  if (!locals.adminUser) return json({ error: 'Sign in required.' }, { status: 401 });
  const entity = url.searchParams.get('entity') ?? '';
  if (url.searchParams.has('q')) {
    return json({ records: await searchDirectoryEntities((url.searchParams.get('q') ?? '').slice(0, 200), entity, platform?.env) });
  }
  return json({ relationships: await directoryRelationshipDetails(entity, platform?.env) });
};

export const POST: RequestHandler = async ({ locals, request, url, platform }) => {
  if (!locals.adminUser) return json({ error: 'Sign in required.' }, { status: 401 });
  if (request.headers.get('origin') !== url.origin) return json({ error: 'Invalid request origin.' }, { status: 403 });
  const form = await request.formData();
  try {
    if (form.get('action') === 'remove') {
      await removeDirectoryRelationship(String(form.get('id') ?? ''), locals.adminUser.githubLogin, platform?.env);
    } else {
      await saveDirectoryRelationship({
        kind: String(form.get('kind') ?? '') as 'references',
        sourceId: String(form.get('sourceId') ?? ''),
        targetId: String(form.get('targetId') ?? ''),
      }, locals.adminUser.githubLogin, platform?.env);
    }
    return json({ saved: true });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Could not update relationship.' }, { status: 400 });
  }
};
