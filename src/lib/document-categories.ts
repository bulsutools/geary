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
