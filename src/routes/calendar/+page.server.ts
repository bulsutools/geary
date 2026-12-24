import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getDb } from '#lib/server/db';
import { loadCalendarDataset } from '#lib/server/directories/events';
import { loadPublicRelationshipsByPrefix } from '#lib/server/directories/public-relations';
import { logServerError } from '#lib/server/log';
import { getTurnstileKeys } from '#lib/server/turnstile';

export const load: PageServerLoad = async ({ platform, url }) => {
  try {
    const db = await getDb(platform?.env);
    const [calendar, relationships] = await Promise.all([
      loadCalendarDataset(platform?.env, false, db),
      loadPublicRelationshipsByPrefix('event:', platform?.env, db),
    ]);
    return { calendar, relationships, turnstileSiteKey: getTurnstileKeys(platform?.env).siteKey };
  } catch (err) {
    logServerError(err, { scope: 'calendar.load', route: url.pathname });
    error(503, 'Academic calendar is temporarily unavailable. Please try again shortly.');
  }
};
