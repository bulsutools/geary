import { z } from 'zod';
import type { CategoryIcon } from '../data/categories';

export const DIRECTORY_SLUGS = ['student-organizations'] as const;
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
];

export const directorySourceSchema = z.object({
  label: z.string().trim().min(1),
  url: z.string().trim().url().optional(),
});

export const directoryLinkSchema = z.object({
  label: z.string().trim().min(1),
  url: z.string().trim().url(),
  kind: z.enum(['facebook', 'website', 'email', 'phone', 'other']).default('other'),
});

export const recordVerificationSchema = z.object({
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

export const directoryCollectionSchema = z.object({
  slug: z.enum(DIRECTORY_SLUGS),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  icon: z.string().trim().min(1),
  legacyArticleSlug: z.string().trim().min(1).optional(),
  updatedDate: z.coerce.date(),
  verifiedBy: z.string().trim().min(1).optional(),
  sources: z.array(directorySourceSchema).min(1),
  records: z.array(studentOrgRecordSchema).min(1),
});

export type DirectorySource = z.infer<typeof directorySourceSchema>;
export type DirectoryLink = z.infer<typeof directoryLinkSchema>;
export type StudentOrgRecord = z.infer<typeof studentOrgRecordSchema>;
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
