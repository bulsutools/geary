import type { PageLoad } from './$types';
import type { MapApiResponse } from '#lib/map-types';

export const load: PageLoad = async ({ fetch, data }) => {
  const response = await fetch('/api/v1/map');
  if (!response.ok) {
    throw new Error(`Failed to load campus map (${response.status})`);
  }
  const map: MapApiResponse = await response.json();
  return { map, locationDocuments: data.locationDocuments, relationships: data.relationships, officeContacts: data.officeContacts, turnstileSiteKey: data.turnstileSiteKey };
};
