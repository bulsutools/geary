import { z } from 'zod';
import type { CategoryIcon } from '../data/categories';

export const DIRECTORY_SLUGS = ['student-organizations', 'bulsu-programs-ay-2027-2028', 'satellite-campus-offices'] as const;
export type DirectorySlug = (typeof DIRECTORY_SLUGS)[number];

export interface DirectoryCollectionMeta {
  slug: DirectorySlug;
  title: string;
  description: string;
  icon: CategoryIcon;
}

export const DIRECTORY_COLLECTIONS: readonly DirectoryCollectionMeta[] = [
  {
    slug: 'student-organizations',
    title: 'Student Organizations',
    description: 'Recognized university-wide and college-based student organizations.',
    icon: 'organizations',
  },
  {
    slug: 'bulsu-programs-ay-2027-2028',
    title: 'BulSU Programs (A.Y. 2027-2028)',
    description: 'Undergraduate degree programs offered across Malolos and external campuses for A.Y. 2027–2028.',
    icon: 'academics',
  },
  {
    slug: 'satellite-campus-offices',
    title: 'Satellite Campus Offices',
    description: 'Official offices and contact details for BulSU satellite campuses.',
    icon: 'campus',
  },
];

export const directorySourceSchema = z.object({
  label: z.string().trim().min(1),
  url: z.string().trim().url().optional(),
});

export const directoryLinkSchema = z.object({
  label: z.string().trim().min(1),
  url: z.url({ protocol: /^(https?|mailto|tel)$/ }),
  kind: z.enum(['facebook', 'website', 'email', 'phone', 'other']).default('other'),
});

export const recordVerificationSchema = z.object({
  subtitle: z.string().optional(),
  values: z.record(z.string(), z.union([
    z.string(), z.boolean(), z.array(directoryLinkSchema),
    z.object({ kind: z.literal('category'), value: z.string() }),
    z.object({ kind: z.literal('college'), name: z.string(), abbr: z.string() }),
  ])).optional(),
  source: directorySourceSchema.optional(),
  verifiedDate: z.string().trim().optional(),
  verifiedBy: z.string().trim().min(1).optional(),
  verificationStatus: z.enum(['verified', 'unverified', 'needs-review']).optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

export const studentOrgRecordSchema = recordVerificationSchema.extend({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  acronym: z.string().trim().min(1).optional(),
  scope: z.enum(['university-wide', 'college-based']),
  category: z.string().trim().min(1).optional(),
  college: z
    .object({
      name: z.string().trim().min(1),
      abbr: z.string().trim().min(1),
    })
    .optional(),
  links: z.array(directoryLinkSchema).default([]),
  aliases: z.array(z.string().trim().min(1)).default([]),
});

export const programRecordSchema = recordVerificationSchema.extend({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  campus: z.string().trim().min(1),
  college: z
    .object({
      name: z.string().trim().min(1),
      abbr: z.string().trim().min(1),
    })
    .optional(),
  examType: z.enum(['board', 'non-board']),
  minGwa: z.string().trim().min(1),
  isNew: z.boolean().default(false),
  aliases: z.array(z.string().trim().min(1)).default([]),
});

export const customRecordSchema = recordVerificationSchema.extend({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  category: z.string().trim().min(1).optional(),
  details: z.string().trim().min(1).optional(),
  links: z.array(directoryLinkSchema).default([]),
  aliases: z.array(z.string().trim().min(1)).default([]),
});

export const officeRecordSchema = recordVerificationSchema.extend({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  campus: z.string().trim().min(1),
  location: z.string().trim().min(1),
  emails: z.array(z.string().trim().email()).default([]),
  phone: z.string().trim().min(1).optional(),
  links: z.array(directoryLinkSchema).default([]),
  aliases: z.array(z.string().trim().min(1)).default([]),
});

const studentOrganizationsDirectorySchema = z.object({
  slug: z.literal('student-organizations'),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  icon: z.string().trim().min(1),
  legacyArticleSlug: z.string().trim().min(1).optional(),
  updatedDate: z.coerce.date(),
  verifiedBy: z.string().trim().min(1).optional(),
  sources: z.array(directorySourceSchema).default([]),
  records: z.array(studentOrgRecordSchema),
});

const programsDirectorySchema = z.object({
  slug: z.literal('bulsu-programs-ay-2027-2028'),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  icon: z.string().trim().min(1),
  legacyArticleSlug: z.string().trim().min(1).optional(),
  updatedDate: z.coerce.date(),
  verifiedBy: z.string().trim().min(1).optional(),
  sources: z.array(directorySourceSchema).default([]),
  records: z.array(programRecordSchema),
});

const officesDirectorySchema = z.object({
  slug: z.literal('satellite-campus-offices'),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  icon: z.string().trim().min(1),
  legacyArticleSlug: z.string().trim().min(1).optional(),
  updatedDate: z.coerce.date(),
  verifiedBy: z.string().trim().min(1).optional(),
  sources: z.array(directorySourceSchema).default([]),
  records: z.array(officeRecordSchema),
});

const customDirectorySchema = z.object({
  isCustom: z.literal(true),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  icon: z.string().trim().min(1),
  legacyArticleSlug: z.string().trim().min(1).optional(),
  updatedDate: z.coerce.date(),
  verifiedBy: z.string().trim().min(1).optional(),
  sources: z.array(directorySourceSchema).default([]),
  records: z.array(customRecordSchema).default([]),
});

export const directoryCollectionSchema = z.union([
  studentOrganizationsDirectorySchema,
  programsDirectorySchema,
  officesDirectorySchema,
  customDirectorySchema,
]);

export type DirectorySource = z.infer<typeof directorySourceSchema>;
export type DirectoryLink = z.infer<typeof directoryLinkSchema>;
export type StudentOrgRecord = z.infer<typeof studentOrgRecordSchema>;
export type ProgramRecord = z.infer<typeof programRecordSchema>;
export type OfficeRecord = z.infer<typeof officeRecordSchema>;
export type CustomDirectoryRecord = z.infer<typeof customRecordSchema>;
export type DirectoryCollection = z.infer<typeof directoryCollectionSchema>;

// Future directory record types for extensibility (University Offices, Administration, USG, LSC)
export interface UniversityOfficeRecord {
  id: string;
  name: string;
  campus: string;
  location: string;
  services: string[];
  email?: string;
  phone?: string;
  hours?: string;
  links: DirectoryLink[];
}

export interface UniversityOfficialRecord {
  id: string;
  name: string;
  position: string;
  unit: string;
  contact?: string;
  links: DirectoryLink[];
}

export interface StudentGovernmentOfficerRecord {
  id: string;
  name: string;
  position: string;
  term: string;
  college?: string;
  contact?: string;
  links: DirectoryLink[];
}
