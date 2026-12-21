import { z } from 'zod';
import type { CategoryIcon } from '../data/categories';

export const DOCUMENT_CATEGORY_SLUGS = [
  'academic-records',
  'certifications',
  'ids-credentials',
] as const;

export type DocumentCategorySlug = (typeof DOCUMENT_CATEGORY_SLUGS)[number];

export interface DocumentCategoryMeta {
  slug: DocumentCategorySlug;
  title: string;
  description: string;
  icon: CategoryIcon;
}

export const DOCUMENT_CATEGORIES: readonly DocumentCategoryMeta[] = [
  {
    slug: 'academic-records',
    title: 'Academic Records',
    description: 'TOR, Certificate of Grades, Course Descriptions, Duplicate Diplomas, Form 137, CAV, and CTC.',
    icon: 'academics',
  },
  {
    slug: 'certifications',
    title: 'Certifications',
    description: 'Good Moral, enrollment/graduation/GWA certifications, and RLE & Undertaking.',
    icon: 'certifications',
  },
  {
    slug: 'ids-credentials',
    title: 'IDs & Credentials',
    description: 'Student ID replacement and Transfer Credentials (Honorable Dismissal).',
    icon: 'document',
  },
];

const sourceSchema = z.object({
  label: z.string().trim().min(1),
  url: z.url().optional(),
});

const linkSchema = z.object({
  label: z.string().trim().min(1),
  href: z.string().trim().min(1),
  external: z.boolean().optional(),
});

const noticeSchema = z.object({
  title: z.string().trim().min(1).optional(),
  tone: z.enum(['info', 'warning']).optional(),
  text: z.string().trim().min(1),
});

const requirementItemSchema = z.object({
  label: z.string().trim().min(1),
  quantity: z.string().trim().min(1).optional(),
  note: z.string().trim().min(1).optional(),
});

const requirementGroupSchema = z.object({
  group: z.string().trim().min(1).optional(),
  note: z.string().trim().min(1).optional(),
  items: z.array(requirementItemSchema).min(1),
});

const procedureStepSchema = z.object({
  title: z.string().trim().min(1),
  instructions: z.string().trim().min(1),
  office: z.string().trim().min(1).optional(),
  officeDirectoryRecordId: z.string().trim().min(1).optional(),
  officeMapHref: z.string().trim().min(1).optional(),
  notice: noticeSchema.optional(),
  links: z.array(linkSchema).optional(),
});

const resourceSchema = z.object({
  label: z.string().trim().min(1),
  href: z.string().trim().min(1),
  kind: z.enum(['form', 'portal', 'template', 'document']).optional(),
  external: z.boolean().optional(),
  note: z.string().trim().min(1).optional(),
});

const issuingOfficeSchema = z.object({
  directoryRecordId: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  id: z.string().trim().min(1).optional(),
  name: z.string().trim().min(1),
  campus: z.string().trim().min(1).optional(),
  location: z.string().trim().min(1).optional(),
  mapHref: z.string().trim().min(1).optional(),
  hours: z.string().trim().min(1).optional(),
  contact: z.string().trim().min(1).optional(),
});

const faqSchema = z.object({
  question: z.string().trim().min(1),
  answer: z.string().trim().min(1),
});

export const documentSchema = z.object({
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Slug must be lowercase kebab-case'),
  name: z.string().trim().min(1, 'Document name is required'),
  shortDescription: z.string().trim().min(1, 'Short description is required'),
  category: z.enum(DOCUMENT_CATEGORY_SLUGS),
  aliases: z.array(z.string().trim().min(1)).default([]),
  updatedDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'updatedDate must be YYYY-MM-DD'),
  freshnessMode: z.enum(['auto', 'time-sensitive', 'evergreen']).optional(),
  verifiedBy: z.string().trim().min(1).optional(),
  summary: z
    .object({
      fee: z.string().trim().min(1).optional(),
      processingTime: z.string().trim().min(1).optional(),
      issuingOfficeDirectoryRecordId: z.string().trim().min(1).optional(),
      issuingOffice: z.string().trim().min(1).optional(),
      extra: z
        .array(
          z.object({
            label: z.string().trim().min(1),
            value: z.string().trim().min(1),
          }),
        )
        .optional(),
    })
    .optional(),
  requirements: z.array(requirementGroupSchema).optional(),
  steps: z.array(procedureStepSchema).optional(),
  resources: z.array(resourceSchema).optional(),
  issuingOffice: issuingOfficeSchema.optional(),
  notices: z.array(noticeSchema).optional(),
  faqs: z.array(faqSchema).optional(),
  additionalNotesMarkdown: z.string().trim().min(1).optional(),
  sources: z.array(sourceSchema).optional(),
  legacyArticleSlug: z.string().trim().min(1).optional(),
});

export type DocumentFrontmatter = z.infer<typeof documentSchema>;
export type DocumentRequirementGroup = z.infer<typeof requirementGroupSchema>;
export type DocumentRequirementItem = z.infer<typeof requirementItemSchema>;
export type DocumentStep = z.infer<typeof procedureStepSchema>;
export type DocumentResource = z.infer<typeof resourceSchema>;
export type DocumentIssuingOffice = z.infer<typeof issuingOfficeSchema>;
export type DocumentNotice = z.infer<typeof noticeSchema>;
export type DocumentFaq = z.infer<typeof faqSchema>;
