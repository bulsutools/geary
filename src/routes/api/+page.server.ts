import type { PageServerLoad } from './$types';
import { isDirectoryApiExposed, serializeDirectoryMetaSummary } from '#lib/server/api-directories';
import { getDb } from '#lib/server/db';
import { logServerError } from '#lib/server/log';
import { loadDirectoryApiMetaFromDb } from '#lib/server/repositories/directories';
import { loadMapDataset } from '#lib/server/repositories/map';
import { buildBreadcrumbJsonLd } from '#lib/seo';
import { requestOrigin } from '#lib/seo-runtime';

export const load: PageServerLoad = async ({ platform, url }) => {
  const baseOrigin = requestOrigin(url);
  const db = await getDb(platform?.env);

  const [directories, mapDataset] = await Promise.all([
    loadDirectoryApiMetaFromDb(platform?.env, db)
      .then((rows) => rows.filter(isDirectoryApiExposed).map(serializeDirectoryMetaSummary))
      .catch((err) => {
        logServerError(err, { scope: 'api-docs.load.directories', route: url.pathname });
        return [];
      }),
    loadMapDataset(platform?.env, db, 'main').catch((err) => {
      logServerError(err, { scope: 'api-docs.load.map', route: url.pathname });
      return null;
    }),
  ]);

  return {
    baseOrigin: baseOrigin.origin,
    directories,
    campuses: mapDataset?.campuses ?? [],
    jsonLd: [
      buildBreadcrumbJsonLd([
        { name: 'Home', url: new URL('/', baseOrigin).href },
        { name: 'Geary API' },
      ]),
    ],
  };
};
