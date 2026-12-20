import { ACADEMIC_CALENDAR_META, type CalendarEvent } from '#lib/calendar-types';
import type { DocumentIssuingOffice } from '#lib/document-schema';
import type { MapDestination } from '#lib/resource-links';
import { ACADEMIC_CALENDAR_EVENTS } from '#lib/server/data/academic-calendar';

// Initial associations reviewed for Step 3. Live edits are stored in Turso.
export const OFFICES = 'bulsu-offices';
export const MAIN = 'Main Campus';
export const REGISTRAR = 'main-campus-office-of-the-university-registrar';

export const officeDestinations: Record<string, MapDestination> = {
  [REGISTRAR]: { building: 'flores-hall', location: 'registrar' },
  'main-campus-cashiers-office': { building: 'flores-hall', location: 'flores-cashier' },
  'main-campus-university-health-services': { building: 'flores-hall', location: 'clinic' },
  'main-campus-office-of-the-university-library': { building: 'e-library' },
};

// Explicit dispositions for reviewed legacy articleSlug pointers. Admissions stays
// internal until its permanent location is confirmed. Existing API metadata is preserved.
export const mapProcedures = [
  { building: 'college-of-law', location: 'pacesetter-office', slug: 'bulsu-student-publication-guide', label: 'How to join the student publication' },
  { building: 'e-library', location: 'elib-learning-commons', slug: 'bulsu-library-guide', section: 'use-the-learning-commons-and-smart-device-zone', label: 'How to use the Learning Commons' },
  { building: 'e-library', location: 'elib-plagiarism-desk', slug: 'bulsu-library-guide', section: 'request-turnitin-plagiarism-and-ai-checking', label: 'How to request a Turnitin check' },
  { building: 'e-library', location: 'elib-smart-device-zone', slug: 'bulsu-library-guide', section: 'use-the-learning-commons-and-smart-device-zone', label: 'How to use the Smart Device Zone' },
  { building: 'flores-hall', location: 'clinic', slug: 'bulsu-medical-and-health-services-guide', label: 'View clinic services for students' },
  { building: 'natividad-hall', location: 'icto-office', slug: 'bulsu-microsoft-student-account-benefits', section: 'reset-passwords-and-fix-microsoft-authenticator-lockouts', label: 'Get help with your student account' },
  { building: 'natividad-hall', location: 'osfas-office', slug: 'complete-guide-to-scholarships-at-bulsu', label: 'Find scholarships and financial assistance' },
  { building: 'roxas-hall', location: 'ppeso-office', slug: 'how-to-apply-for-student-assistantships', label: 'How to apply for a student assistantship' },
];

export function issuingOfficeId(office?: DocumentIssuingOffice): string | undefined {
  // Existing persisted seed records used a role token before record IDs were authored.
  if (office?.directoryRecordId) return office.directoryRecordId;
  if (office?.id === 'registrar' && office.name === 'Office of the University Registrar'
    && (office.campus === MAIN || office.campus === 'Main Campus (with loss report at OSAS)')) return REGISTRAR;
}

const petition = {
  slug: 'academic-load-prerequisites-and-residency',
  heading: 'file-a-class-petition',
  label: 'How to file a class petition',
};
const adjust = {
  slug: 'how-to-add-change-or-drop-subjects',
  heading: 'add-change-or-drop-subjects-in-alab-sms',
  label: 'How to add or change subjects',
};
const drop = {
  slug: adjust.slug,
  heading: 'drop-a-subject-using-the-formal-dropping-form',
  label: 'How to formally drop a subject',
};
type Procedure = typeof petition;

export const procedures: Record<string, readonly Procedure[]> = {
  '2026-08-15': [drop, { slug: 'how-to-file-a-leave-of-absence', heading: 'filing-limits-and-deadlines', label: 'How to file a leave of absence' }],
  '2026-11-11': [petition],
  '2026-11-22': [adjust],
  '2027-04-10': [petition],
  '2027-06-07': [petition],
  '2027-06-11': [adjust],
  '2027-04-21': [
    { slug: 'admission-test-for-bulsu-atbulsu', heading: 'slot-reservation-enrollment-and-orientation', label: 'What to prepare after qualifying' },
    { slug: 'essential-things-freshmen-should-know', heading: 'student-portal-enrollment-and-certificate-of-registration', label: 'How to enroll in the student portal' },
  ],
  '2027-05-10': [
    { slug: 'bulsu-graduation-requirements', heading: 'commencement-exercises-and-the-loyalty-award', label: 'Prepare for commencement' },
  ],
};

export const reverseWindowIds = new Set(['2026-08-15', '2026-11-11', '2026-11-22', '2027-04-10', '2027-06-07', '2027-06-11']);

const reviewedEvents = new Map(ACADEMIC_CALENDAR_EVENTS.filter((event) => procedures[event.id]).map((event) => [event.id, event]));

export function matchesReview(academicYear: string, event: CalendarEvent): boolean {
  const reviewed = reviewedEvents.get(event.id);
  // Older databases used positional IDs. Check the event and its audience before using a legacy ID.
  return !!reviewed && academicYear === ACADEMIC_CALENDAR_META.academicYear
    && event.month === reviewed.month && event.category === reviewed.category
    && event.title === reviewed.title;
}

