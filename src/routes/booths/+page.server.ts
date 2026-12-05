import type { PageServerLoad } from './$types';
import { booths } from '../../data/foundation-booths';

export const load: PageServerLoad = () => {
  return { featuredBoothIndex: Math.floor(Math.random() * booths.length) };
};
