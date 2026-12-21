import { publicDirectoryRelationships } from '#lib/server/directories/public-relations';
import type { PageServerLoad } from './$types';
import { loadDocumentOffices } from '#lib/server/document-offices';
import { savedOfficeMapHref } from '#lib/document-map-links';
import { loadAllDocumentsFromDb } from '#lib/server/repositories/documents';

export const load: PageServerLoad = async ({ platform }) => {
  const [documents, { offices, buildings }] = await Promise.all([
    loadAllDocumentsFromDb(platform?.env).catch(() => []),
    loadDocumentOffices(platform?.env),
  ]);
  const locationDocuments: Record<string, { slug: string; name: string }[]> = {};
  for (const document of documents) {
    const office = document.issuingOffice;
    if (!office) continue;
    const href = offices.find(({ id }) => id === office.directoryRecordId)?.mapHref ?? savedOfficeMapHref(buildings, office.mapHref);
    if (!href) continue;
    const query = new URLSearchParams(href.slice('/map?'.length));
    const location = query.get('location');
    if (!location) continue;
    const key = `${query.get('building')}/${location}`;
    (locationDocuments[key] ??= []).push({ slug: document.slug, name: document.name });
  }
  return { locationDocuments, relationships: await publicDirectoryRelationships(platform?.env) };
};
