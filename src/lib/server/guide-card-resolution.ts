import { guideCardSlots } from '#lib/guide-card-blocks';
import { contextualTarget, type GuideCardPreview } from '#lib/resource-links';
import { getDb, type DbEnv } from '#lib/server/db';
import { readResources, resourceKey, type ReadDb } from './geary-resource-catalog';

function cardReferences(html: string) {
  return [...guideCardSlots(html)].flatMap(({ card }) => {
    if (!card) return [];
    const ref = contextualTarget(card.href);
    return ref ? [ref] : [];
  });
}

export async function loadGuideCardResources(html: string, env?: DbEnv, existingDb?: ReadDb) {
  const refs = cardReferences(html);
  return refs.length ? readResources(existingDb ?? (await getDb(env)), refs) : [];
}

export async function validateGuideCardResources(db: ReadDb, html: string, previousHtml = '') {
  const previous = new Set([...guideCardSlots(previousHtml)].map(({ card }) => card?.href));
  const additions = [...guideCardSlots(html)].flatMap(({ card }) =>
    card && !previous.has(card.href) ? [card.href] : [],
  );
  if (!additions.length) return;
  const refs = additions.map((href) => contextualTarget(href));
  if (refs.some((ref) => !ref || ref.legacy)) throw new Error('Select a Geary resource with its current address.');
  const catalog = new Map((await readResources(db, refs.filter((ref) => ref !== undefined))).map((item) => [resourceKey(item), item]));
  for (const ref of refs) {
    if (!ref) continue;
    const resource = catalog.get(resourceKey(ref));
    if (!resource?.available || (ref.section && !resource.sections.includes(ref.section))) {
      throw new Error('A new Geary resource card points to an unavailable destination.');
    }
  }
}

export async function resolveInlineGuideCards(html: string, env?: DbEnv, existingDb?: ReadDb) {
  const catalog = new Map((await loadGuideCardResources(html, env, existingDb)).map((item) => [resourceKey(item), item]));
  const result: Record<string, GuideCardPreview> = {};
  for (const { card, encoded } of guideCardSlots(html)) {
    const ref = card && contextualTarget(card.href);
    const resource = ref && catalog.get(resourceKey(ref));
    if (!resource?.available || (ref?.section && !resource.sections.includes(ref.section))) continue;
    result[encoded] = {
      action: { href: resource.href + (ref?.section ? '#' + encodeURIComponent(ref.section) : ''),
        label: card?.label ?? resource.title, destination: resource.domain },
      ...(resource.domain === 'calendar' ? { detail: resource.detail } : {}),
    };
  }
  return result;
}
