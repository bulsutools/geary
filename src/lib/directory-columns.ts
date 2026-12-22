import { z } from 'zod';
import { directoryLinkSchema, type DirectoryCollection } from './directory-schema';

export const columnSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9-]*$/).max(60),
  label: z.string().trim().min(1).max(80),
  type: z.enum(['name', 'text', 'category-college', 'links', 'checkbox']),
  filter: z.boolean().default(false),
});
export const directoryColumnsSchema = z.array(columnSchema).min(1).max(30).superRefine((columns, ctx) => {
  if (new Set(columns.map((column) => column.key)).size !== columns.length ||
    columns.filter((column) => column.type === 'name' && column.key === 'name').length !== 1 ||
    columns.some((column) => (column.key === 'name') !== (column.type === 'name'))) {
    ctx.addIssue({ code: 'custom', message: 'Include one Name column and use a unique key for each column.' });
  }
});

export const groupCellSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('category'), value: z.string().trim().max(300) }),
  z.object({ kind: z.literal('college'), name: z.string().trim().min(1).max(300), abbr: z.string().trim().max(80) }),
]);
export type DirectoryColumn = z.infer<typeof columnSchema>;
export type DirectoryCell = string | boolean | z.infer<typeof groupCellSchema> | z.infer<typeof directoryLinkSchema>[];
export type DirectoryCells = Record<string, DirectoryCell>;
export type DirectoryRow = { id: string; name: string; subtitle: string; aliases: string[]; values: DirectoryCells };

export const defaultColumns: DirectoryColumn[] = [
  { key: 'name', label: 'Name', type: 'name', filter: false },
  { key: 'category', label: 'Category', type: 'text', filter: true },
  { key: 'details', label: 'Details', type: 'text', filter: false },
  { key: 'links', label: 'Links', type: 'links', filter: false },
];

export const catalogDefaults: Record<string, DirectoryColumn[]> = {
  'student-organizations': [
    { key: 'name', label: 'Organization', type: 'name', filter: false },
    { key: 'group', label: 'Category / College', type: 'category-college', filter: true },
    { key: 'links', label: 'Links', type: 'links', filter: false },
  ],
  'bulsu-programs-ay-2027-2028': [
    { key: 'name', label: 'Program', type: 'name', filter: false },
    { key: 'campus', label: 'Campus', type: 'text', filter: true },
    { key: 'group', label: 'College', type: 'category-college', filter: true },
    { key: 'exam', label: 'Exam type', type: 'text', filter: true },
    { key: 'gwa', label: 'Minimum GWA', type: 'text', filter: false },
    { key: 'new', label: 'New program', type: 'checkbox', filter: true },
  ],
  'satellite-campus-offices': [
    { key: 'name', label: 'Office', type: 'name', filter: false },
    { key: 'campus', label: 'Campus', type: 'text', filter: true },
    { key: 'location', label: 'Location', type: 'text', filter: false },
    { key: 'links', label: 'Contacts', type: 'links', filter: false },
  ],
};

export const programDirectoryNotes = 'Grade Requirements (Grade 11)\nWith Board / Licensure Exam: GWA of at least 87% and subject grades of at least 85%. Engineering, Architecture and Accountancy require 87% in Math and Science. Secondary Education requires 87% in the major subject. Nursing, Psychology and Medical Technology require 87% in Science.\nNon-Board: Minimum GWA of 85%.\nNo GWA requirement: Industrial Technology and Sports, Exercise and Recreation.';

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
  return value.kind === 'category' ? value.value : [value.abbr, value.name].filter(Boolean).join(' · ');
}
