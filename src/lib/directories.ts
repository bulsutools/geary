import {
  DIRECTORY_COLLECTIONS,
  type DirectoryCollectionMeta,
  type DirectorySlug,
  type StudentOrgRecord,
} from './directory-schema';

export type OrgScopeFilter = 'all' | 'university-wide' | 'college-based';
export type OrgSortOrder = 'name-asc' | 'name-desc' | 'scope' | 'college' | 'links-desc' | 'links-asc';

export interface StudentOrgFilterOptions {
  query?: string;
  scope?: OrgScopeFilter;
  category?: string;
  college?: string;
  sort?: OrgSortOrder;
}

export function getDirectoryCollectionMeta(slug: DirectorySlug): DirectoryCollectionMeta {
  return DIRECTORY_COLLECTIONS.find((c) => c.slug === slug) ?? DIRECTORY_COLLECTIONS[0];
}

/**
 * Filter and sort student organization records by scope, category, college, and search query.
 */
export function filterStudentOrgs(
  records: readonly StudentOrgRecord[],
  options: StudentOrgFilterOptions = {},
): StudentOrgRecord[] {
  const {
    query = '',
    scope = 'all',
    category = 'all',
    college = 'all',
    sort = 'name-asc',
  } = options;

  let filtered = records.filter((record) => {
    if (scope !== 'all' && record.scope !== scope) return false;
    if (category !== 'all' && record.category !== category) return false;
    if (college !== 'all' && record.college?.abbr !== college) return false;
    return true;
  });

  const normalized = query.trim().toLowerCase();
  if (normalized) {
    const tokens = normalized.split(/\s+/).filter(Boolean);
    filtered = filtered.filter((record) => {
      const haystack = [
        record.name,
        record.acronym ?? '',
        record.category ?? '',
        record.college?.name ?? '',
        record.college?.abbr ?? '',
        ...record.aliases,
      ]
        .join(' ')
        .toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });
  }

  if (sort === 'name-desc') {
    return [...filtered].sort((a, b) => b.name.localeCompare(a.name));
  }
  if (sort === 'scope') {
    return [...filtered].sort(
      (a, b) => a.scope.localeCompare(b.scope) || a.name.localeCompare(b.name),
    );
  }
  if (sort === 'college') {
    return [...filtered].sort((a, b) => {
      const groupA = a.college?.abbr ?? a.category ?? '';
      const groupB = b.college?.abbr ?? b.category ?? '';
      return groupA.localeCompare(groupB) || a.name.localeCompare(b.name);
    });
  }
  if (sort === 'links-desc') {
    return [...filtered].sort((a, b) => {
      const hasA = a.links.length > 0 ? 0 : 1;
      const hasB = b.links.length > 0 ? 0 : 1;
      return hasA - hasB || a.name.localeCompare(b.name);
    });
  }
  if (sort === 'links-asc') {
    return [...filtered].sort((a, b) => {
      const hasA = a.links.length > 0 ? 1 : 0;
      const hasB = b.links.length > 0 ? 1 : 0;
      return hasA - hasB || a.name.localeCompare(b.name);
    });
  }
  return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Format contact details cleanly for clipboard copy in directory views.
 */
export function formatDirectoryContactForCopy(label: string, value: string): string {
  return `${label}: ${value.trim()}`;
}
