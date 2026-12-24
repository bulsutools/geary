import type { PageServerLoad } from './$types';
import { isRetiredStandaloneDirectorySlug } from '#lib/directory-collections';
import { adminFreshnessFromRecord } from '#lib/admin-freshness';
import { listUnresolvedLegacyRelationships } from '#lib/server/directories/relationships';
import { loadAllDirectoriesFromDb } from '#lib/server/repositories/directories';

export const load: PageServerLoad = async ({ platform }) => {
  const [dirs, unresolvedLegacy] = await Promise.all([
    loadAllDirectoriesFromDb(platform?.env, true),
    listUnresolvedLegacyRelationships(platform?.env),
  ]);
  return {
    unresolvedLegacy,
    directories: dirs.filter((dir) => !isRetiredStandaloneDirectorySlug(dir.slug)).map((dir) => ({
      slug: dir.slug,
      title: dir.title,
      description: dir.description,
      recordCount: dir.records.length,
      updatedDate: dir.updatedDate.toISOString().slice(0, 10),
      verifiedBy: dir.verifiedBy ?? null,
      freshness: adminFreshnessFromRecord(dir, 'low'),
    })),
  };
};
