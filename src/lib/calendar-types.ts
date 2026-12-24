export type CalendarCategory =
  | 'all'
  | 'undergraduate'
  | 'graduate-school'
  | 'laboratory-high-school'
  | 'college-of-law'
  | 'college-of-medicine'
  | 'holiday';

export interface CalendarCategoryMeta {
  id: CalendarCategory;
  label: string;
}

export interface CalendarEvent {
  id: string;
  month: string;
  monthLabel: string;
  dateText: string;
  title: string;
  category: CalendarCategory;
  subjectToPresidentialChange?: boolean;
  lifecycle?: 'active' | 'cancelled' | 'archived';
  academicCycle?: string;
  lastVerifiedAt?: string | null;
  verifiedBy?: string | null;
  verificationStatus?: string | null;
  validUntil?: string | null;
  volatility?: string | null;
  reviewIntervalDays?: number | null;
}

export const ACADEMIC_CALENDAR_META = {
  academicYear: 'AY 2026–2027',
  sourceLabel: '[UPDATED] BULSU ACADEMIC CALENDAR A.Y. 2026-2027',
  sourceUrl: 'https://www.facebook.com/share/p/153Y4sms3A1/',
  presidentialNote:
    'The BulSU University President is granted authority to approve changes in schedules marked with an asterisk (*), as necessary.',
} as const;

export const CALENDAR_CATEGORIES: readonly CalendarCategoryMeta[] = [
  { id: 'all', label: 'Universal' },
  { id: 'undergraduate', label: 'Undergraduate' },
  { id: 'graduate-school', label: 'Graduate School' },
  { id: 'laboratory-high-school', label: 'Laboratory High School' },
  { id: 'college-of-law', label: 'College of Law' },
  { id: 'college-of-medicine', label: 'College of Medicine' },
  { id: 'holiday', label: 'Holiday' },
] as const;

export const CALENDAR_CATEGORY_MAP: Record<CalendarCategory, CalendarCategoryMeta> = {
  all: { id: 'all', label: 'Universal' },
  undergraduate: { id: 'undergraduate', label: 'Undergraduate' },
  'graduate-school': { id: 'graduate-school', label: 'Graduate School' },
  'laboratory-high-school': { id: 'laboratory-high-school', label: 'Laboratory High School' },
  'college-of-law': { id: 'college-of-law', label: 'College of Law' },
  'college-of-medicine': { id: 'college-of-medicine', label: 'College of Medicine' },
  holiday: { id: 'holiday', label: 'Holiday' },
};

export interface CalendarApiResponse {
  meta: typeof ACADEMIC_CALENDAR_META;
  categories: readonly CalendarCategoryMeta[];
  events: readonly CalendarEvent[];
}
