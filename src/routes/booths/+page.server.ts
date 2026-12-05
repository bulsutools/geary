import type { PageServerLoad } from './$types';
import { error } from '@sveltejs/kit';
import { BOOTH_DIRECTORY_ENABLED } from '#lib/event-config';
import { booths } from '../../data/foundation-booths';

export const load: PageServerLoad = () => {
  if (!BOOTH_DIRECTORY_ENABLED) error(404, 'Not found');
  return { featuredBoothIndex: Math.floor(Math.random() * booths.length) };
};
