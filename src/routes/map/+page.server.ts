import {
  loadLocationOfficeContacts,
  loadPublicRelationshipsByPrefix,
  type LocationOfficeContact,
} from '#lib/server/directories/public-relations';
import { getTurnstileKeys } from '#lib/server/turnstile';
import type { PageServerLoad } from './$types';
import { getDb } from '#lib/server/db';
import { logServerError } from '#lib/server/log';
import { loadDocumentOffices } from '#lib/server/document-offices';
import { savedOfficeMapHref } from '#lib/document-map-links';
import { loadAllDocumentsFromDb } from '#lib/server/repositories/documents';
import { resolveBuildingCampusId } from '#lib/server/repositories/map';

export const load: PageServerLoad = async ({ platform, url }) => {
  const db = await getDb(platform?.env);
  const explicitCampus = url.searchParams.get('campus')?.trim() ?? '';
  const targetBuilding = url.searchParams.get('building')?.trim() ?? '';
  const [documents, officeData, locationRelationships, buildingRelationships, officeContacts, buildingCampus] = await Promise.all([
    loadAllDocumentsFromDb(platform?.env, db).catch((err) => {
      logServerError(err, { scope: 'map.load.documents', route: url.pathname });
      return [];
    }),
    loadDocumentOffices(platform?.env, db).catch((err) => {
      logServerError(err, { scope: 'map.load.offices', route: url.pathname });
      return { offices: [], buildings: [] };
    }),
    loadPublicRelationshipsByPrefix('location:', platform?.env, db).catch((err) => {
      logServerError(err, { scope: 'map.load.relationships', route: url.pathname });
      return {};
    }),
    loadPublicRelationshipsByPrefix('building:', platform?.env, db).catch((err) => {
      logServerError(err, { scope: 'map.load.buildingRelationships', route: url.pathname });
      return {};
    }),
    loadLocationOfficeContacts(platform?.env, db).catch((err) => {
      logServerError(err, { scope: 'map.load.officeContacts', route: url.pathname });
      return {} as Record<string, LocationOfficeContact[]>;
    }),
    !explicitCampus && targetBuilding
      ? resolveBuildingCampusId(targetBuilding, platform?.env, db).catch(() => null)
      : Promise.resolve(null),
  ]);
  const relationships = { ...buildingRelationships, ...locationRelationships };
  const { offices, buildings } = officeData;
  const officeById = new Map(offices.map((office) => [office.id, office]));
  const locationDocuments: Record<string, { slug: string; name: string }[]> = {};
  for (const document of documents) {
    const office = document.issuingOffice;
    if (!office) continue;
    const href =
      (office.directoryRecordId ? officeById.get(office.directoryRecordId)?.mapHref : undefined) ??
      savedOfficeMapHref(buildings, office.mapHref);
    if (!href) continue;
    const query = new URLSearchParams(href.slice('/map?'.length));
    const location = query.get('location');
    if (!location) continue;
    const key = `${query.get('building')}/${location}`;
    (locationDocuments[key] ??= []).push({ slug: document.slug, name: document.name });
  }
  const resolvedCampusId = explicitCampus || buildingCampus || 'main';
  return { resolvedCampusId, locationDocuments, relationships, officeContacts, turnstileSiteKey: getTurnstileKeys(platform?.env).siteKey };
};
