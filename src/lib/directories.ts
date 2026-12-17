import {
  DIRECTORY_COLLECTIONS,
  type DirectoryCollectionMeta,
  type DirectorySlug,
  type OfficeRecord,
  type ProgramRecord,
  type StudentOrgRecord,
} from './directory-schema';

export type OrgScopeFilter = 'all' | 'university-wide' | 'college-based';
export type OrgSortOrder = 'name-asc' | 'name-desc' | 'scope' | 'college' | 'links-desc' | 'links-asc';

export type ProgramExamTypeFilter = 'all' | 'board' | 'non-board';
export type ProgramSortOrder =
  | 'name-asc'
  | 'name-desc'
  | 'campus-asc'
  | 'campus-desc'
  | 'exam-type-asc'
  | 'exam-type-desc'
  | 'gwa-desc'
  | 'gwa-asc';

export type OfficeSortOrder =
  | 'name-asc'
  | 'name-desc'
  | 'campus-asc'
  | 'campus-desc'
  | 'links-desc'
  | 'links-asc';

export interface OfficeFilterOptions {
  query?: string;
  campus?: string;
  sort?: OfficeSortOrder;
}

export interface StudentOrgFilterOptions {
  query?: string;
  scope?: OrgScopeFilter;
  category?: string;
  college?: string;
  sort?: OrgSortOrder;
}

export interface ProgramFilterOptions {
  query?: string;
  campus?: string;
  college?: string;
  examType?: ProgramExamTypeFilter;
  newOnly?: boolean;
  sort?: ProgramSortOrder;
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
 * Filter and sort BulSU degree programs by campus, college, board exam type, new flag, and query.
 */
export function filterPrograms(
  records: readonly ProgramRecord[],
  options: ProgramFilterOptions = {},
): ProgramRecord[] {
  const {
    query = '',
    campus = 'all',
    college = 'all',
    examType = 'all',
    newOnly = false,
    sort = 'name-asc',
  } = options;

  let filtered = records.filter((record) => {
    if (campus !== 'all' && record.campus !== campus) return false;
    if (college !== 'all' && record.college?.abbr !== college) return false;
    if (examType !== 'all' && record.examType !== examType) return false;
    if (newOnly && !record.isNew) return false;
    return true;
  });

  const normalized = query.trim().toLowerCase();
  if (normalized) {
    const tokens = normalized.split(/\s+/).filter(Boolean);
    filtered = filtered.filter((record) => {
      const haystack = [
        record.name,
        record.campus,
        record.college?.name ?? '',
        record.college?.abbr ?? '',
        record.examType === 'board' ? 'board exam' : 'non-board',
        record.minGwa,
        record.isNew ? 'new program' : '',
        ...record.aliases,
      ]
        .join(' ')
        .toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });
  }

  if (sort === 'name-desc') {
    return [...filtered].sort((a, b) => b.name.localeCompare(a.name) || a.campus.localeCompare(b.campus));
  }
  if (sort === 'campus-asc') {
    return [...filtered].sort(
      (a, b) =>
        a.campus.localeCompare(b.campus) ||
        (a.college?.abbr ?? '').localeCompare(b.college?.abbr ?? '') ||
        a.name.localeCompare(b.name),
    );
  }
  if (sort === 'campus-desc') {
    return [...filtered].sort(
      (a, b) =>
        b.campus.localeCompare(a.campus) ||
        (b.college?.abbr ?? '').localeCompare(a.college?.abbr ?? '') ||
        a.name.localeCompare(b.name),
    );
  }
  if (sort === 'exam-type-asc') {
    return [...filtered].sort(
      (a, b) => a.examType.localeCompare(b.examType) || a.name.localeCompare(b.name),
    );
  }
  if (sort === 'exam-type-desc') {
    return [...filtered].sort(
      (a, b) => b.examType.localeCompare(a.examType) || a.name.localeCompare(b.name),
    );
  }
  if (sort === 'gwa-desc') {
    return [...filtered].sort(
      (a, b) => b.minGwa.localeCompare(a.minGwa) || a.name.localeCompare(b.name),
    );
  }
  if (sort === 'gwa-asc') {
    return [...filtered].sort(
      (a, b) => a.minGwa.localeCompare(b.minGwa) || a.name.localeCompare(b.name),
    );
  }
  return [...filtered].sort((a, b) => a.name.localeCompare(b.name) || a.campus.localeCompare(b.campus));
}

/**
 * Filter and sort BulSU office records by campus and search query.
 */
export function filterOffices(
  records: readonly OfficeRecord[],
  options: OfficeFilterOptions = {},
): OfficeRecord[] {
  const { query = '', campus = 'all', sort = 'name-asc' } = options;

  let filtered = records.filter((record) => {
    if (campus !== 'all' && record.campus !== campus) return false;
    return true;
  });

  const normalized = query.trim().toLowerCase();
  if (normalized) {
    const tokens = normalized.split(/\s+/).filter(Boolean);
    filtered = filtered.filter((record) => {
      const haystack = [
        record.name,
        record.campus,
        record.location,
        ...record.emails,
        record.phone ?? '',
        ...record.aliases,
      ]
        .join(' ')
        .toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });
  }

  if (sort === 'name-desc') {
    return [...filtered].sort((a, b) => b.name.localeCompare(a.name) || a.campus.localeCompare(b.campus));
  }
  if (sort === 'campus-asc') {
    return [...filtered].sort((a, b) => a.campus.localeCompare(b.campus) || a.name.localeCompare(b.name));
  }
  if (sort === 'campus-desc') {
    return [...filtered].sort((a, b) => b.campus.localeCompare(a.campus) || a.name.localeCompare(b.name));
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
  return [...filtered].sort((a, b) => a.name.localeCompare(b.name) || a.campus.localeCompare(b.campus));
}

/**
 * Format contact details cleanly for clipboard copy in directory views.
 */
export function formatDirectoryContactForCopy(label: string, value: string): string {
  return `${label}: ${value.trim()}`;
}
