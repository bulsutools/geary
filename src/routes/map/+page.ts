import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import type { MapApiResponse } from '#lib/map-types';

export const load: PageLoad = async ({ fetch, data, url }) => {
  const campusId = url.searchParams.get('campus')?.trim() || data.resolvedCampusId || 'main';
  const endpoint = campusId === 'main' ? '/api/v1/map' : `/api/v1/map?${new URLSearchParams({ campus: campusId })}`;
  const response = await fetch(endpoint);
  if (response.status === 404) {
    throw error(404, 'Campus map not found');
  }
  if (!response.ok) {
    error(503, 'Campus map temporarily unavailable. Please try again.');
  }
  const map: MapApiResponse = await response.json();
  return { map, locationDocuments: data.locationDocuments, relationships: data.relationships, officeContacts: data.officeContacts, turnstileSiteKey: data.turnstileSiteKey };
};
