import type { CalendarCategory, CalendarEvent } from '#lib/calendar-types';

export {
  ACADEMIC_CALENDAR_META,
  CALENDAR_CATEGORIES,
  CALENDAR_CATEGORY_MAP,
  type CalendarCategory,
  type CalendarCategoryMeta,
  type CalendarEvent,
} from '#lib/calendar-types';

interface RawMonthBlock {
  month: string;
  monthLabel: string;
  events: ReadonlyArray<{
    id: string;
    dateText: string;
    category: CalendarCategory;
    title: string;
    subjectToPresidentialChange?: boolean;
  }>;
}

// Existing IDs are public references. Assign new events unique IDs and keep IDs on edits.
const RAW_CALENDAR_MONTHS: readonly RawMonthBlock[] = [
  {
    month: '2026-06',
    monthLabel: 'June 2026',
    events: [
      {
        id: '2026-06-01',
        dateText: '29',
        category: 'all',
        title: 'Start of Classes for 1st Semester AY 2026-2027',
      },
      {
        id: '2026-06-02',
        dateText: '29 to Jul 11',
        category: 'all',
        title:
          'Change of Matriculation for 1st Semester of AY 2026-2027 / Enrollment of approved petition classes for 1st Semester AY 2026-2027',
      },
    ],
  },
  {
    month: '2026-07',
    monthLabel: 'July 2026',
    events: [
      {
        id: '2026-07-01',
        dateText: '1',
        category: 'college-of-medicine',
        title:
          'Orientation of incoming 1st year students for the College of Medicine of 1st Semester AY 2026-2027',
      },
      {
        id: '2026-07-02',
        dateText: '1 to 3',
        category: 'college-of-medicine',
        title: 'Annual Comprehensive Exam for 2nd Year and 3rd Year Medicine Students',
      },
      {
        id: '2026-07-03',
        dateText: '1 to 31',
        category: 'undergraduate',
        title: 'National Disaster Resilience Month / HIV AIDS Awareness Month / Nutrition Month',
      },
      {
        id: '2026-07-04',
        dateText: '4',
        category: 'graduate-school',
        title: 'Last Session of C Classes of 2nd Trimester AY 2025-2026',
      },
      {
        id: '2026-07-05',
        dateText: '6',
        category: 'college-of-medicine',
        title: 'Start of Classes for College of Medicine 1st Semester AY 2026-2027',
      },
      {
        id: '2026-07-06',
        dateText: '6 to 9',
        category: 'graduate-school',
        title: 'Encoding of Grades for 2nd Trimester AY 2025-2026',
      },
      {
        id: '2026-07-07',
        dateText: '6 to 10',
        category: 'undergraduate',
        title: 'Local Academic Deliberation for Post-Academic Graduation of AY 2025-2026',
      },
      {
        id: '2026-07-08',
        dateText: '8 to 15',
        category: 'college-of-law',
        title: 'Qualifying Examinations for Review Subjects (JD 4th Year)',
      },
      {
        id: '2026-07-09',
        dateText: '10',
        category: 'graduate-school',
        title: 'Orientation of the new students for the 3rd Trimester AY 2025-2026',
      },
      {
        id: '2026-07-10',
        dateText: '11',
        category: 'graduate-school',
        title: 'First Session of A Classes of 3rd Trimester AY 2025-2026',
      },
      {
        id: '2026-07-11',
        dateText: '13 to 17',
        category: 'college-of-law',
        title: 'Enrollment Period for 1st Semester, AY 2026-2027 (JD/MLS and Refresher)',
      },
      {
        id: '2026-07-12',
        dateText: '13 to 18',
        category: 'graduate-school',
        title:
          'Hybrid enrollment of Thesis-Dissertation Writing/Comprehensive examination and new in writing',
      },
      {
        id: '2026-07-13',
        dateText: '13 to Aug 7',
        category: 'graduate-school',
        title: 'Dropping of subjects',
      },
      {
        id: '2026-07-14',
        dateText: '18',
        category: 'college-of-law',
        title: 'Freshmen and Transferee Student Orientation for 1st Semester, AY 2026-2027',
      },
      {
        id: '2026-07-15',
        dateText: '20',
        category: 'college-of-law',
        title: 'Start of Classes for 1st Semester, AY 2026-2027 (JD/MLS and Refresher)',
      },
      {
        id: '2026-07-16',
        dateText: '20',
        category: 'undergraduate',
        title: 'University Academic Council for Post-Academic Graduation of AY 2025-2026',
        subjectToPresidentialChange: true,
      },
      {
        id: '2026-07-17',
        dateText: '21 to Aug 7',
        category: 'college-of-law',
        title: 'Adding and Changing of Subject/s Period (JD and MLS)',
      },
      {
        id: '2026-07-18',
        dateText: '27',
        category: 'all',
        title: 'Midterm Examination 1st Semester AY 2026-2027 - Medical Technology Graduating students',
      },
    ],
  },
  {
    month: '2026-08',
    monthLabel: 'August 2026',
    events: [
      {
        id: '2026-08-01',
        dateText: '1 to 31',
        category: 'undergraduate',
        title: 'Buwan ng Wika / Breastfeeding Awareness Month',
      },
      {
        id: '2026-08-02',
        dateText: '1',
        category: 'graduate-school',
        title: 'Last session of A Classes of 3rd Trimester AY 2025-2026',
      },
      {
        id: '2026-08-03',
        dateText: '7',
        category: 'graduate-school',
        title:
          'PM - Orientation of Comprehensive Examination Takers, Thesis/Dissertation/Practice-based/Capstone Project Writing',
      },
      {
        id: '2026-08-04',
        dateText: '8',
        category: 'graduate-school',
        title: 'First Session of B Classes of 3rd Trimester AY 2025-2026',
      },
      {
        id: '2026-08-05',
        dateText: '9',
        category: 'undergraduate',
        title: 'National Indigenous Peoples Day',
      },
      {
        id: '2026-08-06',
        dateText: '10 to Sep 5',
        category: 'graduate-school',
        title: 'GSAT Application for 1st Trimester AY 2026-2027',
      },
      {
        id: '2026-08-07',
        dateText: '10 to 14',
        category: 'college-of-medicine',
        title: 'Preliminary Examination for College of Medicine for 1st Semester AY 2026-2027',
      },
      {
        id: '2026-08-08',
        dateText: '15',
        category: 'holiday',
        title: 'Bulacan Foundation Day (Special Non-Working Holiday - Proclamation No. 625, July 5, 2022)',
      },
      {
        id: '2026-08-09',
        dateText: '17 to 21',
        category: 'graduate-school',
        title: 'Review for Comprehensive Examination',
      },
      {
        id: '2026-08-10',
        dateText: '20',
        category: 'graduate-school',
        title: 'Orientation of the New Students for the 3rd Trimester AY 2025-2026',
      },
      {
        id: '2026-08-11',
        dateText: '21',
        category: 'holiday',
        title: 'Ninoy Aquino Day (Special Non-Working Holiday)',
      },
      {
        id: '2026-08-12',
        dateText: '22',
        category: 'graduate-school',
        title: 'Day 1 Comprehensive Examination (Core)',
      },
      {
        id: '2026-08-13',
        dateText: '24 to 29',
        category: 'all',
        title: 'Midterm Examination (1st Semester AY 2026-2027)',
      },
      {
        id: '2026-08-14',
        dateText: '27 to 28',
        category: 'laboratory-high-school',
        title: 'LHS First Term Examination',
      },
      {
        id: '2026-08-15',
        dateText: '28',
        category: 'all',
        title:
          'Last day of dropping of subjects / application for leave of absence for 1st Semester of AY 2026-2027',
      },
      {
        id: '2026-08-16',
        dateText: '29',
        category: 'graduate-school',
        title:
          'Day 2 Comprehensive Examination (Major) / Last session of B Classes of 3rd Trimester AY 2025-2026',
      },
      {
        id: '2026-08-17',
        dateText: '30',
        category: 'holiday',
        title: 'Marcelo H. Del Pilar Day (Special Non-Working Holiday - R.A. No. 7449, April 27, 1992)',
      },
      {
        id: '2026-08-18',
        dateText: '31',
        category: 'holiday',
        title: 'National Heroes Day (Regular Holiday)',
      },
    ],
  },
  {
    month: '2026-09',
    monthLabel: 'September 2026',
    events: [
      {
        id: '2026-09-01',
        dateText: '1 to 7',
        category: 'all',
        title: 'Midterm Examination (1st Semester AY 2026-2027)',
      },
      {
        id: '2026-09-02',
        dateText: '5',
        category: 'graduate-school',
        title: 'First Session of C Classes of 3rd Trimester AY 2025-2026',
      },
      {
        id: '2026-09-03',
        dateText: '6',
        category: 'graduate-school',
        title: 'Graduate School Admission Test (GSAT) for the 1st Trimester AY 2026-2027',
      },
      {
        id: '2026-09-04',
        dateText: '7 to 11',
        category: 'graduate-school',
        title: 'Interview of GSAT Passers',
      },
      {
        id: '2026-09-05',
        dateText: '8',
        category: 'holiday',
        title:
          'Feast of Nativity of the Blessed Virgin Mary (Special Working Holiday - R.A. No. 1370, August 8, 2019)',
      },
      {
        id: '2026-09-06',
        dateText: '8 to 10',
        category: 'undergraduate',
        title: 'University Health Break',
      },
      {
        id: '2026-09-07',
        dateText: '10',
        category: 'college-of-law',
        title: 'Last day of dropping of subject/s (JD and MLS)',
      },
      {
        id: '2026-09-08',
        dateText: '13, 16, 20',
        category: 'college-of-law',
        title: 'Midterm Mock Bar Examinations (JD 4th Year)',
      },
      {
        id: '2026-09-09',
        dateText: '14',
        category: 'laboratory-high-school',
        title: 'Encoding of First Term Grades',
      },
      {
        id: '2026-09-10',
        dateText: '14 to 18',
        category: 'undergraduate',
        title: 'PWD Rights Week',
      },
      {
        id: '2026-09-11',
        dateText: '14 to 19',
        category: 'college-of-law',
        title: 'Midterm Examinations Week (JD 1st to 3rd Years)',
      },
      {
        id: '2026-09-12',
        dateText: '14 to 26',
        category: 'graduate-school',
        title: 'Hybrid enrollment for the New Students (Academics) for the 1st Trimester AY 2026-2027',
      },
      {
        id: '2026-09-13',
        dateText: '15',
        category: 'holiday',
        title: '127th Anniversary of the Malolos Congress (Proclamation No. 40, August 17, 2022)',
      },
      {
        id: '2026-09-14',
        dateText: '15',
        category: 'laboratory-high-school',
        title: 'End of First Term',
      },
      {
        id: '2026-09-15',
        dateText: '19',
        category: 'college-of-law',
        title: 'National Law Day',
      },
      {
        id: '2026-09-16',
        dateText: '21',
        category: 'undergraduate',
        title: 'Medical Technology Graduation for AY 2025-2026',
        subjectToPresidentialChange: true,
      },
      {
        id: '2026-09-17',
        dateText: '21 to 25',
        category: 'college-of-medicine',
        title: 'Midterm Examination for College of Medicine for 1st Semester AY 2026-2027',
      },
      {
        id: '2026-09-18',
        dateText: '21 to 26',
        category: 'college-of-law',
        title: 'Faculty Performance Evaluation Week',
      },
      {
        id: '2026-09-19',
        dateText: '21 to Oct 3',
        category: 'graduate-school',
        title:
          'Hybrid enrollment for Continuing Students and Returning Students with Lapsed Residency (Academic) for the 1st Trimester AY 2026-2027',
      },
      {
        id: '2026-09-20',
        dateText: '22',
        category: 'laboratory-high-school',
        title:
          'Issuance of First Term Report Card (meeting with the parents and election of homeroom PTA Officers)',
      },
      {
        id: '2026-09-21',
        dateText: '22',
        category: 'undergraduate',
        title: 'Kainang Pamilyang Pilipino Mahalaga Day',
      },
      {
        id: '2026-09-22',
        dateText: '26',
        category: 'graduate-school',
        title: 'Last Session of C Classes of 3rd Trimester AY 2025-2026',
      },
      {
        id: '2026-09-23',
        dateText: '28',
        category: 'all',
        title:
          'Final Examination for 1st Semester AY 2026-2027 - Medical Technology Graduating Students',
      },
      {
        id: '2026-09-24',
        dateText: '28 to Oct 2',
        category: 'college-of-medicine',
        title: 'Health Break for College of Medicine for 1st Semester AY 2026-2027',
      },
      {
        id: '2026-09-25',
        dateText: '28 to Oct 2',
        category: 'graduate-school',
        title: 'Encoding of grades for 3rd Trimester AY 2025-2026',
      },
    ],
  },
  {
    month: '2026-10',
    monthLabel: 'October 2026',
    events: [
      {
        id: '2026-10-01',
        dateText: '1 to 7',
        category: 'undergraduate',
        title: 'Elderly Filipino Week',
      },
      {
        id: '2026-10-02',
        dateText: '1 to 31',
        category: 'undergraduate',
        title: 'National Indigenous Peoples Month / Breast Cancer Awareness Month',
      },
      {
        id: '2026-10-03',
        dateText: '2',
        category: 'graduate-school',
        title: 'Orientation of the New Students for the 1st Trimester AY 2026-2027',
      },
      {
        id: '2026-10-04',
        dateText: '3',
        category: 'graduate-school',
        title: 'First Session of A Classes of 1st Trimester AY 2026-2027',
      },
      {
        id: '2026-10-05',
        dateText: '5',
        category: 'undergraduate',
        title: 'BulSU Faculty Appreciation Day',
        subjectToPresidentialChange: true,
      },
      {
        id: '2026-10-06',
        dateText: '5 to 7',
        category: 'all',
        title:
          'Comprehensive Examination for 1st Semester AY 2026-2027 - Medical Technology Graduating Students',
      },
      {
        id: '2026-10-07',
        dateText: '5 to 31',
        category: 'graduate-school',
        title: 'Dropping of Subject/s',
      },
      {
        id: '2026-10-08',
        dateText: '6 to 9',
        category: 'undergraduate',
        title: 'University Intramurals 2026',
        subjectToPresidentialChange: true,
      },
      {
        id: '2026-10-09',
        dateText: '12 to 16',
        category: 'all',
        title:
          'Online posting of grades for 1st Semester AY 2026-2027 - Medical Technology Graduating Students',
      },
      {
        id: '2026-10-10',
        dateText: '15 to 17',
        category: 'all',
        title:
          'Online enrollment of graduating students of Medical Technology for 2nd Semester AY 2026-2027',
      },
      {
        id: '2026-10-11',
        dateText: '19',
        category: 'all',
        title: 'Start of 2nd Semester of AY 2026-2027 - Medical Technology Graduating Students',
      },
      {
        id: '2026-10-12',
        dateText: '23',
        category: 'graduate-school',
        title:
          'PM - Orientation of Comprehensive Examination Takers, Thesis/Dissertation/Practice-based/Capstone Project Writing',
      },
      {
        id: '2026-10-13',
        dateText: '24',
        category: 'graduate-school',
        title: 'Last Session of A Classes of 1st Trimester AY 2026-2027',
      },
      {
        id: '2026-10-14',
        dateText: '26 to Nov 21',
        category: 'graduate-school',
        title: 'GSAT Application for the 2nd Trimester of AY 2026-2027',
      },
      {
        id: '2026-10-15',
        dateText: '31',
        category: 'graduate-school',
        title: 'First Session of B Classes of 1st Trimester AY 2026-2027',
      },
    ],
  },
  {
    month: '2026-11',
    monthLabel: 'November 2026',
    events: [
      {
        id: '2026-11-01',
        dateText: '1',
        category: 'holiday',
        title: "All Saints' Day (Special Non-Working Holiday)",
      },
      {
        id: '2026-11-02',
        dateText: '2',
        category: 'holiday',
        title: "All Souls' Day (Observance)",
      },
      {
        id: '2026-11-03',
        dateText: '3 to 6',
        category: 'graduate-school',
        title: 'Review of Comprehensive Examination',
      },
      {
        id: '2026-11-04',
        dateText: '3 to 7',
        category: 'all',
        title: 'Final Examination for 1st Semester AY 2026-2027',
      },
      {
        id: '2026-11-05',
        dateText: '3 to 9',
        category: 'college-of-medicine',
        title: 'Final Examination for College of Medicine for 1st Semester AY 2026-2027',
      },
      {
        id: '2026-11-06',
        dateText: '4 to 5',
        category: 'all',
        title: 'Founding Anniversary of Bustos Campus',
      },
      {
        id: '2026-11-07',
        dateText: '7',
        category: 'graduate-school',
        title: 'Day 1 Comprehensive Examination (Core)',
      },
      {
        id: '2026-11-08',
        dateText: '7',
        category: 'all',
        title: 'End of Classes 1st Semester AY 2026-2027',
      },
      {
        id: '2026-11-09',
        dateText: '9 to 11',
        category: 'all',
        title: 'Online Posting of Grades for 1st Semester of AY 2026-2027',
      },
      {
        id: '2026-11-10',
        dateText: '9 to 14',
        category: 'college-of-law',
        title: 'Final Subject Assessments Week (JD 4th Year)',
      },
      {
        id: '2026-11-11',
        dateText: '12 to 17',
        category: 'all',
        title: 'Application of Petitioned Classes for 2nd Semester AY 2026-2027',
      },
      {
        id: '2026-11-12',
        dateText: '12',
        category: 'all',
        title: 'Online enrollment of 3rd, 4th and 5th Year Regular Students / Night Class',
      },
      {
        id: '2026-11-13',
        dateText: '13',
        category: 'all',
        title: 'Online enrollment of 1st and 2nd Year Regular Students / CPTE and CPE Students',
      },
      {
        id: '2026-11-14',
        dateText: '14',
        category: 'all',
        title: 'Online enrollment for Irregular Students',
      },
      {
        id: '2026-11-15',
        dateText: '14',
        category: 'graduate-school',
        title: 'Day 2 Comprehensive Examination (Major)',
      },
      {
        id: '2026-11-16',
        dateText: '15',
        category: 'all',
        title: 'Online enrollment for late enrollees',
      },
      {
        id: '2026-11-17',
        dateText: '15, 18, 22',
        category: 'college-of-law',
        title: 'Final Mock Bar Examinations (JD 4th Year)',
      },
      {
        id: '2026-11-18',
        dateText: '16',
        category: 'all',
        title: 'Start of Classes for 2nd Semester AY 2026-2027',
      },
      {
        id: '2026-11-19',
        dateText: '16 to 20',
        category: 'college-of-medicine',
        title: 'Enrollment of students of College of Medicine for 2nd Semester AY 2026-2027',
      },
      {
        id: '2026-11-20',
        dateText: '16 to 21',
        category: 'college-of-law',
        title: 'Final Examinations Week (JD 1st to 3rd Years)',
      },
      {
        id: '2026-11-21',
        dateText: '16 to 22',
        category: 'college-of-law',
        title: 'Comprehensive Examinations Week (MLS)',
      },
      {
        id: '2026-11-22',
        dateText: '16 to 28',
        category: 'all',
        title: 'Change of Matriculation for 2nd Semester of AY 2026-2027',
      },
      {
        id: '2026-11-23',
        dateText: '19',
        category: 'undergraduate',
        title: "International Men's Day",
      },
      {
        id: '2026-11-24',
        dateText: '21',
        category: 'graduate-school',
        title: 'Last Session of B Classes of 1st Trimester AY 2026-2027',
      },
      {
        id: '2026-11-25',
        dateText: '22',
        category: 'graduate-school',
        title: 'Graduate School Admission Test for the 2nd Trimester AY 2026-2027',
      },
      {
        id: '2026-11-26',
        dateText: '23',
        category: 'college-of-medicine',
        title: 'Start of Classes for College of Medicine 2nd Semester AY 2026-2027',
      },
      {
        id: '2026-11-27',
        dateText: '23 to 28',
        category: 'college-of-law',
        title:
          'Departmental Examinations Week (JD 1st to 3rd Years) / Oral Examinations (Revalida) Week (JD 4th Year)',
      },
      {
        id: '2026-11-28',
        dateText: '23 to 27',
        category: 'graduate-school',
        title: 'Interview of GSAT Passers',
      },
      {
        id: '2026-11-29',
        dateText: '23 to 27',
        category: 'undergraduate',
        title: 'Local Academic Deliberation for Mid-Academic Graduation of AY 2026-2027',
      },
      {
        id: '2026-11-30',
        dateText: '25 to Dec 12',
        category: 'undergraduate',
        title: '18-Day Campaign to End Violence Against Women',
      },
      {
        id: '2026-11-31',
        dateText: '26 to 27',
        category: 'laboratory-high-school',
        title: 'Second Term Exam',
      },
      {
        id: '2026-11-32',
        dateText: '28',
        category: 'graduate-school',
        title: 'First Session of C Classes of 1st Trimester AY 2026-2027',
      },
      {
        id: '2026-11-33',
        dateText: '28 to Dec 12',
        category: 'graduate-school',
        title: 'Enrollment of New Students (Academics) for the 2nd Trimester AY 2026-2027',
      },
      {
        id: '2026-11-34',
        dateText: '30',
        category: 'holiday',
        title: 'Bonifacio Day (Regular Holiday)',
      },
    ],
  },
  {
    month: '2026-12',
    monthLabel: 'December 2026',
    events: [
      {
        id: '2026-12-01',
        dateText: '1 to 4',
        category: 'undergraduate',
        title: 'University Foundation Week 2026',
        subjectToPresidentialChange: true,
      },
      {
        id: '2026-12-02',
        dateText: '3',
        category: 'undergraduate',
        title: 'International Day of Persons with Disabilities',
      },
      {
        id: '2026-12-03',
        dateText: '7',
        category: 'undergraduate',
        title: 'University Academic Council for Mid-Academic Graduation of AY 2026-2027',
        subjectToPresidentialChange: true,
      },
      {
        id: '2026-12-04',
        dateText: '7',
        category: 'all',
        title:
          'Preliminary Examination for 2nd Semester AY 2026-2027 - Medical Technology Graduating Students',
      },
      {
        id: '2026-12-05',
        dateText: '7 to 19',
        category: 'graduate-school',
        title: 'Enrollment of Continuing Students (Academics) for the 2nd Trimester AY 2026-2027',
      },
      {
        id: '2026-12-06',
        dateText: '8',
        category: 'holiday',
        title:
          'Feast of the Immaculate Conception (Special Non-Working Holiday - R.A. No. 10966, Dec. 28, 2017)',
      },
      {
        id: '2026-12-07',
        dateText: '14',
        category: 'laboratory-high-school',
        title: 'Encoding of 2nd Term Grades',
      },
      {
        id: '2026-12-08',
        dateText: '14 to Jan 9',
        category: 'graduate-school',
        title:
          'Hybrid enrollment for Thesis-Dissertation Writing/Comprehensive examinations and New Writing for the 2nd Trimester AY 2026-2027',
      },
      {
        id: '2026-12-09',
        dateText: '15',
        category: 'college-of-law',
        title: 'Submission and posting of Final Grades for 1st Semester AY 2026-2027 (JD/MLS and Refresher)',
      },
      {
        id: '2026-12-10',
        dateText: '18',
        category: 'undergraduate',
        title: 'University-wide Pasasalamat 2026',
        subjectToPresidentialChange: true,
      },
      {
        id: '2026-12-11',
        dateText: '19',
        category: 'graduate-school',
        title: 'PM - Year-end party / Last Session of C Classes for 1st Trimester AY 2026-2027',
      },
      {
        id: '2026-12-12',
        dateText: '21 to Jan 3',
        category: 'all',
        title: "Christmas Break (14 Days: Faculty's PVP)",
      },
      {
        id: '2026-12-13',
        dateText: '21 to Jan 8',
        category: 'graduate-school',
        title: 'Encoding of Grades for 1st Trimester AY 2026-2027',
      },
      {
        id: '2026-12-14',
        dateText: '23',
        category: 'graduate-school',
        title: 'First Day of Christmas Break',
      },
      {
        id: '2026-12-15',
        dateText: '25',
        category: 'holiday',
        title: 'Christmas Day (Regular Holiday)',
      },
      {
        id: '2026-12-16',
        dateText: '30',
        category: 'holiday',
        title: 'Rizal Day (Regular Holiday)',
      },
      {
        id: '2026-12-17',
        dateText: '31',
        category: 'holiday',
        title: "Last Day of the Year (New Year's Eve) - Special Non-Working Holiday",
      },
    ],
  },
  {
    month: '2027-01',
    monthLabel: 'January 2027',
    events: [
      {
        id: '2027-01-01',
        dateText: '1',
        category: 'holiday',
        title: "New Year's Day (Regular Holiday)",
      },
      {
        id: '2027-01-02',
        dateText: '4',
        category: 'all',
        title: 'Resumption of Classes of 2nd Semester AY 2026-2027',
      },
      {
        id: '2027-01-03',
        dateText: '8',
        category: 'graduate-school',
        title: 'Orientation of the New Students for the 2nd Trimester AY 2026-2027',
      },
      {
        id: '2027-01-04',
        dateText: '8',
        category: 'laboratory-high-school',
        title: 'Issuance of Second Term Report Card',
      },
      {
        id: '2027-01-05',
        dateText: '9',
        category: 'graduate-school',
        title: 'First session of A Classes of 2nd Trimester AY 2026-2027',
      },
      {
        id: '2027-01-06',
        dateText: '11',
        category: 'all',
        title:
          'Midterm Examination for 2nd Semester AY 2026-2027 - 3rd Year Medical Technology Students',
      },
      {
        id: '2027-01-07',
        dateText: '11 to Feb 5',
        category: 'graduate-school',
        title: 'Dropping of subject/s',
      },
      {
        id: '2027-01-08',
        dateText: '11 to 15',
        category: 'college-of-medicine',
        title: 'Preliminary Examination for College of Medicine for 2nd Semester AY 2026-2027',
      },
      {
        id: '2027-01-09',
        dateText: '11 to 15',
        category: 'college-of-law',
        title: 'Enrollment period for 2nd Semester AY 2026-2027 (JD/MLS and Refresher)',
      },
      {
        id: '2027-01-10',
        dateText: '18',
        category: 'college-of-law',
        title: 'Start of Classes for 2nd Semester AY 2026-2027 (JD/MLS and Refresher)',
      },
      {
        id: '2027-01-11',
        dateText: '18 to 22',
        category: 'all',
        title: 'Online posting of grades 1st Semester AY 2026-2027 - Medical Technology Graduating Students',
      },
      {
        id: '2027-01-12',
        dateText: '18 to Feb 5',
        category: 'college-of-law',
        title: 'Adding and Changing of Subject/s Period (JD and MLS)',
      },
      {
        id: '2027-01-13',
        dateText: '22',
        category: 'all',
        title:
          'Last day of dropping subject/s / application for leave of absence for 2nd Semester AY 2026-2027',
      },
      {
        id: '2027-01-14',
        dateText: '23',
        category: 'holiday',
        title: 'First Philippine Republic (Special Non-Working Holiday - R.A. 11014, April 5, 2018)',
      },
      {
        id: '2027-01-15',
        dateText: '25 to 30',
        category: 'all',
        title: 'Midterm Examination (2nd Semester AY 2026-2027)',
      },
      {
        id: '2027-01-16',
        dateText: '29',
        category: 'graduate-school',
        title:
          'PM - Orientation of Comprehensive Examination Takers, Thesis/Dissertation/Practice-based/Capstone Project Writing',
      },
      {
        id: '2027-01-17',
        dateText: '30',
        category: 'graduate-school',
        title: 'Last Session of A Classes for 2nd Trimester AY 2026-2027',
      },
    ],
  },
  {
    month: '2027-02',
    monthLabel: 'February 2027',
    events: [
      {
        id: '2027-02-01',
        dateText: '1 to 3',
        category: 'undergraduate',
        title: 'University Health Break',
      },
      {
        id: '2027-02-02',
        dateText: '6',
        category: 'holiday',
        title: "Chinese Lunar New Year's Day (Special Non-Working Holiday)",
      },
      {
        id: '2027-02-03',
        dateText: '22 to 23',
        category: 'laboratory-high-school',
        title: 'Grade 10 Last Term Exam',
      },
      {
        id: '2027-02-04',
        dateText: '22 to 26',
        category: 'college-of-medicine',
        title: 'Midterm Examination for College of Medicine for 2nd Semester AY 2026-2027',
      },
      {
        id: '2027-02-05',
        dateText: '25',
        category: 'holiday',
        title: 'EDSA Revolution / People Power Revolution Anniversary Day',
      },
    ],
  },
  {
    month: '2027-03',
    monthLabel: 'March 2027',
    events: [
      {
        id: '2027-03-01',
        dateText: '1 to 31',
        category: 'undergraduate',
        title: "Women's Month",
      },
      {
        id: '2027-03-02',
        dateText: '5',
        category: 'laboratory-high-school',
        title: 'Grade 10 Deliberation of Honors',
      },
      {
        id: '2027-03-03',
        dateText: '8 to 13',
        category: 'all',
        title:
          'Final Examination for Graduating Students and 3rd Year Medical Technology Students for 2nd Semester of AY 2026-2027',
      },
      {
        id: '2027-03-04',
        dateText: '10',
        category: 'holiday',
        title: "Eid'l Fitr - Festival of Breaking the Fast (Regular Holiday)",
      },
      {
        id: '2027-03-05',
        dateText: '11',
        category: 'college-of-law',
        title: 'Last day of dropping of subject/s (JD and MLS)',
      },
      {
        id: '2027-03-06',
        dateText: '14, 17, 21',
        category: 'college-of-law',
        title: 'Midterm Mock Bar Examinations (JD 4th Year)',
      },
      {
        id: '2027-03-07',
        dateText: '15 to 16',
        category: 'laboratory-high-school',
        title: 'Last Term Exam (Grade 7 - 9)',
      },
      {
        id: '2027-03-08',
        dateText: '15 to 20',
        category: 'college-of-law',
        title: 'Midterm Examinations Week (JD 1st to 3rd Years)',
      },
      {
        id: '2027-03-09',
        dateText: '15 to 20',
        category: 'all',
        title: 'Online Posting of Grades for Graduating Students for 2nd Semester of AY 2026-2027',
      },
      {
        id: '2027-03-10',
        dateText: '22',
        category: 'laboratory-high-school',
        title: 'Encoding of Last Term Grade (Grade 7 - 9)',
      },
      {
        id: '2027-03-11',
        dateText: '22',
        category: 'all',
        title: 'White Coat and Pinning Ceremony for Batch 2028',
      },
      {
        id: '2027-03-12',
        dateText: '22 to 26',
        category: 'college-of-medicine',
        title: 'Health Break for College of Medicine for 2nd Semester AY 2026-2027',
      },
      {
        id: '2027-03-13',
        dateText: '25',
        category: 'holiday',
        title: 'Maundy Thursday (Regular Holiday)',
      },
      {
        id: '2027-03-14',
        dateText: '26',
        category: 'holiday',
        title: 'Good Friday (Regular Holiday)',
      },
      {
        id: '2027-03-15',
        dateText: '27',
        category: 'holiday',
        title: 'Black Saturday (Special Non-Working Holiday)',
      },
      {
        id: '2027-03-16',
        dateText: '28',
        category: 'holiday',
        title: 'Easter Sunday (Observance)',
      },
      {
        id: '2027-03-17',
        dateText: '28 to Apr 2',
        category: 'college-of-law',
        title: 'Faculty Performance Evaluation Week',
      },
      {
        id: '2027-03-18',
        dateText: '29 to Apr 3',
        category: 'all',
        title:
          'Final Examination for Non-Graduating Students and Medical Technology Graduating Students for 2nd Semester of AY 2026-2027',
      },
      {
        id: '2027-03-19',
        dateText: '29 to Apr 2',
        category: 'laboratory-high-school',
        title: 'Signing of clearance and completion of requirements',
      },
      {
        id: '2027-03-20',
        dateText: '30',
        category: 'laboratory-high-school',
        title: 'Deliberation of Honors (Grade 7 - 9)',
      },
      {
        id: '2027-03-21',
        dateText: '31 to Apr 2',
        category: 'undergraduate',
        title: 'Local Academic Deliberation for Regular Graduation of AY 2026-2027',
      },
    ],
  },
  {
    month: '2027-04',
    monthLabel: 'April 2027',
    events: [
      {
        id: '2027-04-01',
        dateText: '2, 5 to 6',
        category: 'laboratory-high-school',
        title: 'Rehearsal Moving Up and Recognition',
      },
      {
        id: '2027-04-02',
        dateText: '3',
        category: 'all',
        title: 'End of Classes for 2nd Semester AY 2026-2027',
      },
      {
        id: '2027-04-03',
        dateText: '5',
        category: 'all',
        title:
          'Comprehensive Examination for 2nd Semester AY 2026-2027 - Medical Technology Graduating Students',
      },
      {
        id: '2027-04-04',
        dateText: '5 to 8',
        category: 'all',
        title:
          'Online Posting of Grades for Non-Graduating Students and Medical Technology Graduating Students for 2nd Semester of AY 2026-2027',
      },
      {
        id: '2027-04-05',
        dateText: '5 to 9',
        category: 'college-of-medicine',
        title: 'Final Examination for College of Medicine for 2nd Semester AY 2026-2027',
      },
      {
        id: '2027-04-06',
        dateText: '7',
        category: 'laboratory-high-school',
        title: 'Baccalaureate Mass and Recognition Day',
      },
      {
        id: '2027-04-07',
        dateText: '8',
        category: 'laboratory-high-school',
        title: 'Moving Up Ceremony / LHS End of School Year 2026-2027',
      },
      {
        id: '2027-04-08',
        dateText: '9',
        category: 'holiday',
        title: 'Day of Valor / Araw ng Kagitingan (Regular Holiday)',
      },
      {
        id: '2027-04-09',
        dateText: '12',
        category: 'laboratory-high-school',
        title: 'Reading of forms',
      },
      {
        id: '2027-04-10',
        dateText: '12 to 14',
        category: 'all',
        title: 'Application of Petitioned Classes for Post-Academic AY 2026-2027',
      },
      {
        id: '2027-04-11',
        dateText: '12 to 14',
        category: 'all',
        title: 'Online Enrollment for Regularly Offered Post-Academic Classes of AY 2026-2027',
      },
      {
        id: '2027-04-12',
        dateText: '12 to 16',
        category: 'college-of-medicine',
        title: 'Comprehensive Examination for all students of the College of Medicine',
      },
      {
        id: '2027-04-13',
        dateText: '13',
        category: 'laboratory-high-school',
        title: 'Sectioning and Preparation of Report Cards',
      },
      {
        id: '2027-04-14',
        dateText: '14',
        category: 'laboratory-high-school',
        title: 'Issuance of Last Term Report Card',
      },
      {
        id: '2027-04-15',
        dateText: '15 to 18',
        category: 'all',
        title:
          'Online enrollment of Approved Petition Class for Post-Academic AY 2026-2027 and late enrollees',
      },
      {
        id: '2027-04-16',
        dateText: '16',
        category: 'undergraduate',
        title: 'University Academic Council for Regular Graduation of AY 2026-2027',
        subjectToPresidentialChange: true,
      },
      {
        id: '2027-04-17',
        dateText: '19',
        category: 'all',
        title: 'Start of Classes for Post-Academic AY 2026-2027',
      },
      {
        id: '2027-04-18',
        dateText: '19 to 20',
        category: 'all',
        title: 'Change of Matriculation for Post-Academic AY 2026-2027',
      },
      {
        id: '2027-04-19',
        dateText: '19 to 23',
        category: 'laboratory-high-school',
        title: 'Application of Incoming Grade 7 Students',
      },
      {
        id: '2027-04-20',
        dateText: '19 to 23',
        category: 'college-of-medicine',
        title: 'Remedial examination for conditional students of the College of Medicine',
      },
      {
        id: '2027-04-21',
        dateText: '26 to 30',
        category: 'all',
        title:
          'Submission of Entry Requirements of Qualified First Year Students and Pre-enrollment and Online Enrollment of Freshmen for 1st Semester of AY 2027-2028',
      },
      {
        id: '2027-04-22',
        dateText: '26 to 30',
        category: 'college-of-law',
        title: 'Final Subject Assessments Week (JD 4th Year)',
      },
      {
        id: '2027-04-23',
        dateText: '26 to 30',
        category: 'laboratory-high-school',
        title: 'Interview of incoming Grade 7 Applicants',
      },
      {
        id: '2027-04-24',
        dateText: '30',
        category: 'all',
        title:
          'Last day of dropping subject/s / application for leave of absence for Summer 2026-2027',
      },
    ],
  },
  {
    month: '2027-05',
    monthLabel: 'May 2027',
    events: [
      {
        id: '2027-05-01',
        dateText: '1',
        category: 'holiday',
        title: 'Labor Day (Regular Holiday)',
      },
      {
        id: '2027-05-02',
        dateText: '2',
        category: 'laboratory-high-school',
        title: 'Incoming Grade 7 Entrance Exam',
      },
      {
        id: '2027-05-03',
        dateText: '3 to 4',
        category: 'all',
        title: 'Midterm Examination Period for Post-Academic AY 2026-2027',
      },
      {
        id: '2027-05-04',
        dateText: '3 to 8',
        category: 'college-of-law',
        title: 'Oral Examinations (Revalida) Week (JD 4th Year)',
      },
      {
        id: '2027-05-05',
        dateText: '4',
        category: 'all',
        title: 'Placement Examination of BSIT in Meneses Campus',
      },
      {
        id: '2027-05-06',
        dateText: '5',
        category: 'all',
        title: 'Placement Examination for the incoming 3rd Year BSBA students in Sarmiento Campus',
      },
      {
        id: '2027-05-07',
        dateText: '6 to 7',
        category: 'all',
        title: 'Placement Examination of BSHM in Meneses Campus',
      },
      {
        id: '2027-05-08',
        dateText: '9, 12, 16',
        category: 'college-of-law',
        title: 'Final Mock Bar Examinations (JD 4th Year)',
      },
      {
        id: '2027-05-09',
        dateText: '16',
        category: 'holiday',
        title: "Eid'l Adha - Feast of the Sacrifice (Regular Holiday)",
      },
      {
        id: '2027-05-10',
        dateText: '17 to 21, 24',
        category: 'undergraduate',
        title: 'Regular Graduation of AY 2026-2027 (86th Commencement Exercises)',
        subjectToPresidentialChange: true,
      },
      {
        id: '2027-05-11',
        dateText: '17 to 22',
        category: 'college-of-law',
        title:
          'Final Examinations Week (JD 1st to 3rd Years) / Comprehensive Examinations Week (MLS)',
      },
      {
        id: '2027-05-12',
        dateText: '24 to 28',
        category: 'laboratory-high-school',
        title: 'Enrollment schedule for School Year 2027-2028',
      },
      {
        id: '2027-05-13',
        dateText: '24 to 29',
        category: 'college-of-law',
        title: 'Departmental Examinations Week (JD 1st to 3rd Years)',
      },
      {
        id: '2027-05-14',
        dateText: '27 to 29',
        category: 'all',
        title: 'Final Examination Period for Post-Academic AY 2026-2027',
      },
      {
        id: '2027-05-15',
        dateText: '29',
        category: 'all',
        title: 'End of Classes for Post-Academic AY 2026-2027',
      },
      {
        id: '2027-05-16',
        dateText: '31',
        category: 'all',
        title: 'Online enrollment for 4th and 5th Year Regular Students',
      },
      {
        id: '2027-05-17',
        dateText: '31 to Jun 2',
        category: 'all',
        title: 'Online Posting of Grades for Post-Academic AY 2026-2027',
      },
    ],
  },
  {
    month: '2027-06',
    monthLabel: 'June 2027',
    events: [
      {
        id: '2027-06-01',
        dateText: '1',
        category: 'all',
        title: 'Online enrollment of 3rd Year Regular Students / Night Class',
      },
      {
        id: '2027-06-02',
        dateText: '2',
        category: 'all',
        title: 'Online enrollment of 2nd Year Regular Students / CPE / CPTE Students',
      },
      {
        id: '2027-06-03',
        dateText: '3 to 4',
        category: 'all',
        title: 'Online enrollment for Irregular Students and late enrollees',
      },
      {
        id: '2027-06-04',
        dateText: '5',
        category: 'college-of-law',
        title: 'College Academic Council Meeting / Deliberation of Graduating Students',
      },
      {
        id: '2027-06-05',
        dateText: '5',
        category: 'all',
        title:
          'Qualifying Examination for the incoming 2nd year, 3rd year, and 4th year education students in Sarmiento Campus',
      },
      {
        id: '2027-06-06',
        dateText: '7',
        category: 'college-of-law',
        title: 'Submission and posting of Final Grades for 2nd Semester AY 2026-2027 (JD 4th Year)',
      },
      {
        id: '2027-06-07',
        dateText: '7 to 11',
        category: 'all',
        title: 'Application of Petitioned Classes for 1st Semester AY 2027-2028',
      },
      {
        id: '2027-06-08',
        dateText: '7 to 11',
        category: 'all',
        title: 'Online enrollment of Shiftees/Transferees/Second Undergraduate Course Takers',
      },
      {
        id: '2027-06-09',
        dateText: '12',
        category: 'holiday',
        title: 'Philippine Independence Day (Regular Holiday)',
      },
      {
        id: '2027-06-10',
        dateText: '14',
        category: 'all',
        title: 'Start of Classes for 1st Semester AY 2027-2028',
      },
      {
        id: '2027-06-11',
        dateText: '14 to 25',
        category: 'all',
        title: 'Change of Matriculation for 1st Semester of AY 2027-2028',
      },
      {
        id: '2027-06-12',
        dateText: '19',
        category: 'college-of-law',
        title: 'Recollection Activity of Graduating Students',
      },
      {
        id: '2027-06-13',
        dateText: '21 to 23',
        category: 'undergraduate',
        title: 'Local Academic Deliberation for Post-Academic Graduation of AY 2026-2027',
      },
      {
        id: '2027-06-14',
        dateText: '22',
        category: 'college-of-law',
        title:
          'Submission and posting of Final Grades for 2nd Semester AY 2026-2027 (JD 1st to 3rd Year/MLS and Refresher)',
      },
    ],
  },
];

export function flattenCalendarMonths(blocks: readonly RawMonthBlock[]): CalendarEvent[] {
  return blocks.flatMap(
    (block) =>
      block.events.map((event) => ({
        id: event.id,
        month: block.month,
        monthLabel: block.monthLabel,
        dateText: event.dateText,
        title: event.title,
        category: event.category,
        ...(event.subjectToPresidentialChange ? { subjectToPresidentialChange: true } : {}),
      }))
  );
}

export const ACADEMIC_CALENDAR_EVENTS = flattenCalendarMonths(RAW_CALENDAR_MONTHS);
