import type { DirectoryCollection, DirectoryLink } from './directory-schema';

export type DirectoryColumn = {
  key: string;
  label: string;
  type: 'name' | 'text' | 'category-college' | 'links' | 'checkbox';
  filter: boolean;
};

export type GroupCell =
  | { kind: 'category'; value: string }
  | { kind: 'college'; name: string; abbr: string };

export type DirectoryCell = string | boolean | GroupCell | DirectoryLink[];
export type DirectoryCells = Record<string, DirectoryCell>;
export type DirectoryRow = { id: string; name: string; subtitle: string; aliases: string[]; values: DirectoryCells };

export function toDirectoryRow(record: DirectoryCollection['records'][number]): DirectoryRow {
  const stored = record.values ?? {};
  const values: DirectoryCells = {};
  if ('category' in record && record.category) values.category = record.category;
  if ('details' in record && record.details) values.details = record.details;
  if ('college' in record && record.college) values.group = { kind: 'college', ...record.college };
  else if ('scope' in record) values.group = { kind: 'category', value: record.category || (record.scope === 'university-wide' ? 'University-wide' : '') };
  if ('campus' in record) values.campus = record.campus;
  if ('location' in record) values.location = record.location;
  if ('examType' in record) {
    values.exam = record.examType === 'board' ? 'Board' : 'Non-board';
    values.gwa = record.minGwa;
    values.new = record.isNew;
  }
  if ('links' in record) values.links = [...record.links];
  if ('emails' in record) values.links = [
    ...record.emails.map((email) => ({ kind: 'email' as const, label: email, url: 'mailto:' + email })),
    ...(record.phone ? [{ kind: 'phone' as const, label: record.phone, url: 'tel:' + record.phone.replace(/[^+0-9]/g, '') }] : []),
    ...record.links,
  ];
  return { id: record.id, name: record.name, subtitle: record.subtitle ?? ('acronym' in record ? record.acronym ?? '' : ''), aliases: record.aliases, values: { ...values, ...stored } };
}

export function cellText(value?: DirectoryCell) {
  if (typeof value === 'string') return value;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (!value) return '';
  if (Array.isArray(value)) return value.map((link) => link.label).join(' · ');
  if (value.kind === 'category') return value.value;
  if (value.name && value.abbr && value.abbr !== value.name) return `${value.name} (${value.abbr})`;
  return value.name || value.abbr;
}
