import { directoryCollectionSchema, type DirectoryCollection } from '#lib/directory-schema';
import studentOrganizations from './student-organizations.json';
import bulsuPrograms from './bulsu-programs-ay-2027-2028.json';
import bulsuOffices from './bulsu-offices.json';

const RAW_DIRECTORIES: readonly unknown[] = [studentOrganizations, bulsuPrograms, bulsuOffices];

function compileDirectories(rawItems: readonly unknown[]): DirectoryCollection[] {
  const seenSlugs = new Set<string>();
  const compiled: DirectoryCollection[] = [];

  for (const raw of rawItems) {
    const parsed = directoryCollectionSchema.safeParse(raw);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
        .join('; ');
      throw new Error(`Invalid directory schema: ${issues}`);
    }

    const dir = parsed.data;
    if (seenSlugs.has(dir.slug)) {
      throw new Error(`Duplicate directory slug: ${dir.slug}`);
    }
    seenSlugs.add(dir.slug);
    compiled.push(dir);
  }

  return compiled.sort((a, b) => a.title.localeCompare(b.title));
}

export const ALL_DIRECTORIES: readonly DirectoryCollection[] = compileDirectories(RAW_DIRECTORIES);

export const DIRECTORIES_BY_SLUG = new Map<string, DirectoryCollection>(
  ALL_DIRECTORIES.map((dir) => [dir.slug, dir]),
);

export const LEGACY_ARTICLE_TO_DIRECTORY_SLUG = new Map<string, string>(
  ALL_DIRECTORIES.filter((dir): dir is DirectoryCollection & { legacyArticleSlug: string } =>
    Boolean(dir.legacyArticleSlug),
  ).map((dir) => [dir.legacyArticleSlug, dir.slug]),
);

export function loadAllDirectories(): readonly DirectoryCollection[] {
  return ALL_DIRECTORIES;
}

export function loadDirectoryBySlug(slug: string): DirectoryCollection | undefined {
  return DIRECTORIES_BY_SLUG.get(slug);
}
