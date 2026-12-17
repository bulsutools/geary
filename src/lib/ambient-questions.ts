export type BubbleTone = 'neutral' | 'crimson' | 'gold';

export interface AmbientQuestion {
  id: string;
  text: string;
  tone: BubbleTone;
}

export const AMBIENT_QUESTION_POOL: readonly AmbientQuestion[] = [
  { id: 'tor-req', text: 'How do I request my TOR? 🤔', tone: 'neutral' },
  { id: 'enroll-start', text: 'When does enrollment start? 😅', tone: 'crimson' },
  { id: 'registrar-loc', text: 'Where is the registrar? 🧐', tone: 'gold' },
  { id: 'shift-prog', text: 'How do I shift programs? 😕', tone: 'neutral' },
  { id: 'lost-id', text: 'Nawala ID ko, paano kumuha ulit? 😰', tone: 'crimson' },
  { id: 'honors-gwa', text: 'Can I graduate with honors? 🤩', tone: 'gold' },
  { id: 'scholarship-apply', text: 'May open scholarships ba ngayon? 🙏', tone: 'neutral' },
  { id: 'atbulsu-req', text: 'What are the ATBULSU requirements? 🤓', tone: 'crimson' },
  { id: 'cog-req', text: 'Paano mag-request ng COG? 🙂', tone: 'gold' },
  { id: 'add-drop', text: 'How do I add or drop subjects? 😵‍💫', tone: 'neutral' },
  { id: 'good-moral', text: 'Saan kinukuha ang Good Moral? 😇', tone: 'crimson' },
  { id: 'loa-file', text: 'How do I file a Leave of Absence? 😌', tone: 'gold' },
  { id: 'transfer-in', text: 'How do I transfer to BulSU? 😮', tone: 'neutral' },
  { id: 'fail-subj', text: 'What happens if I fail a subject? 😬', tone: 'crimson' },
  { id: 'cor-copy', text: 'Saan makukuha yung COR? 📄', tone: 'gold' },
  { id: 'gwa-calc', text: 'Paano i-compute ang GWA sa BulSU? 🧮', tone: 'neutral' },
  { id: 'cashier-loc', text: 'Saan banda yung Cashier’s Office? 🧐', tone: 'crimson' },
  { id: 'inc-grade', text: 'Paano ayusin ang INC grade? 😅', tone: 'gold' },
  { id: 'petition-class', text: 'How do petition classes work? 🙋', tone: 'neutral' },
  { id: 'dress-code', text: 'Strict ba sa dress code sa gate? 😬', tone: 'crimson' },
  { id: 'library-hours', text: 'Anong oras bukas ang e-Library? 📚', tone: 'gold' },
  { id: 'portal-pass', text: 'Nakalimutan ko password sa portal 😰', tone: 'neutral' },
  { id: 'bulsu-email', text: 'How do I activate my BulSU email? 📧', tone: 'crimson' },
  { id: 'clinic-loc', text: 'Saan yung university clinic? 🩺', tone: 'gold' },
  { id: 'osas-loc', text: 'Where is OSAS located? 📍', tone: 'neutral' },
  { id: 'honorable-dismissal', text: 'Paano kumuha ng Honorable Dismissal? 🤔', tone: 'crimson' },
  { id: 'form-137', text: 'Pwede bang kumuha ng second copy ng Form 137? 📝', tone: 'gold' },
  { id: 'diploma-dup', text: 'Nawala diploma ko, may duplicate ba? 😨', tone: 'neutral' },
  { id: 'cav-ched', text: 'How do I get CAV for abroad? ✈️', tone: 'crimson' },
  { id: 'ctc-docs', text: 'Saan nagpapa-certified true copy? 📋', tone: 'gold' },
  { id: 'course-desc', text: 'How to request Course Description? 📘', tone: 'neutral' },
  { id: 'dean-list', text: 'May Dean’s List ba sa BulSU? 🏅', tone: 'crimson' },
  { id: 'latin-honors', text: 'What GWA is needed for Cum Laude? 🎓', tone: 'gold' },
  { id: 'ojt-reqs', text: 'Anong requirements bago mag-OJT? 💼', tone: 'neutral' },
  { id: 'grad-reqs', text: 'What are the graduation requirements? 🎓', tone: 'crimson' },
  { id: 'midyear-classes', text: 'May midyear classes ba this year? ☀️', tone: 'gold' },
  { id: 'uniform-sched', text: 'Kailan kailangan naka-uniform? 👔', tone: 'neutral' },
  { id: 'hair-color', text: 'Bawal ba may kulay ang buhok? 💇', tone: 'crimson' },
  { id: 'stud-org', text: 'Paano sumali sa student orgs? 🤝', tone: 'gold' },
  { id: 'cict-orgs', text: 'What orgs are under CICT? 💻', tone: 'neutral' },
  { id: 'coe-orgs', text: 'Anong orgs meron sa Engineering? ⚙️', tone: 'crimson' },
  { id: 'student-assist', text: 'Paano mag-apply bilang Student Assistant? 💼', tone: 'gold' },
  { id: 'tes-tdp', text: 'Kailan release ng TES / TDP? 💰', tone: 'neutral' },
  { id: 'dost-office', text: 'Saan yung DOST office sa campus? 🔬', tone: 'crimson' },
  { id: 'canteen-food', text: 'Saan masarap kumain sa campus? 🍜', tone: 'gold' },
  { id: 'con-canteen', text: 'Bukas na ba yung CON Canteen? 🍽️', tone: 'neutral' },
  { id: 'lovers-lane', text: 'Saan banda yung Lovers’ Lane? 🌿', tone: 'crimson' },
  { id: 'bustos-campus', text: 'Anong programs meron sa Bustos Campus? 🏫', tone: 'gold' },
  { id: 'sarmiento-campus', text: 'May BSIT ba sa Sarmiento Campus? 💻', tone: 'neutral' },
  { id: 'hagonoy-campus', text: 'What courses are offered in Hagonoy? 🎓', tone: 'crimson' },
  { id: 'meneses-campus', text: 'Saan banda yung Meneses Campus? 📍', tone: 'gold' },
  { id: 'san-rafael', text: 'May BS Nursing ba sa San Rafael? 🩺', tone: 'neutral' },
  { id: 'plaridel-ext', text: 'What programs are in Plaridel Extension? ✈️', tone: 'crimson' },
  { id: 'board-gwa', text: 'Anong GWA need sa board courses? 📊', tone: 'gold' },
  { id: 'cit-gwa', text: 'May GWA requirement ba sa CIT? 🔧', tone: 'neutral' },
  { id: 'cybersec-new', text: 'Totoo bang may BS Cybersecurity na sa BulSU? 🔐', tone: 'crimson' },
  { id: 'envi-plan', text: 'New program ba yung BS Environmental Planning? 🌱', tone: 'gold' },
  { id: 'crim-hagonoy', text: 'May Criminology na ba sa Hagonoy? ⚖️', tone: 'neutral' },
  { id: 'tuition-free', text: 'Free tuition ba lahat ng undergrad sa BulSU? 💸', tone: 'crimson' },
  { id: 'misc-fees', text: 'Magkano miscellaneous fees per sem? 🧾', tone: 'gold' },
  { id: 'doc-stamp', text: 'Saan nakakabili ng documentary stamp? ✉️', tone: 'neutral' },
  { id: 'alvarado-hall', text: 'Saan yung Alvarado Hall? 🏛️', tone: 'crimson' },
  { id: 'flores-hall', text: 'Anong offices nasa Flores Hall? 🏢', tone: 'gold' },
  { id: 'pimentel-hall', text: 'Saan banda yung Pimentel Hall? 🗺️', tone: 'neutral' },
  { id: 'natividad-hall', text: 'Where is Natividad Hall located? 📍', tone: 'crimson' },
  { id: 'federizo-hall', text: 'Anong building yung Federizo Hall? 🏫', tone: 'gold' },
  { id: 'carpio-hall', text: 'Saan yung Carpio Hall? 🧭', tone: 'neutral' },
  { id: 'activity-center', text: 'Where is the Activity Center? 🏟️', tone: 'crimson' },
  { id: 'valencia-hall', text: 'Saan yung Valencia Hall? 🏛️', tone: 'gold' },
  { id: 'gate-4', text: 'Bukas ba Gate 4 ngayon? 🚪', tone: 'neutral' },
  { id: 'attendance-rule', text: 'Ilang absences bago ma-FDA? 📅', tone: 'crimson' },
  { id: 'overload-units', text: 'Pwede bang mag-overload ng units? 📚', tone: 'gold' },
  { id: 'residency-rule', text: 'Ilang years maximum residency sa BulSU? ⏳', tone: 'neutral' },
  { id: 'summer-classes', text: 'May summer term ba for failed subjects? ☀️', tone: 'crimson' },
  { id: 'grievance-form', text: 'Paano mag-file ng student complaint? ⚖️', tone: 'gold' },
  { id: 'guidance-office', text: 'Free ba counseling sa Guidance Office? 💚', tone: 'neutral' },
  { id: 'plagscan-lib', text: 'Saan nagpapa-plagiarism check ng thesis? 📑', tone: 'crimson' },
  { id: 'github-pack', text: 'Pwede ba BulSU email sa GitHub Student Pack? 💻', tone: 'gold' },
  { id: 'ms365-free', text: 'May free Microsoft 365 ba ang BulSUans? 📊', tone: 'neutral' },
  { id: 'canva-edu', text: 'How to claim Canva Education with BulSU email? 🎨', tone: 'crimson' },
  { id: 'alumni-office', text: 'Saan yung Alumni Office? 🎓', tone: 'gold' },
  { id: 'rgo-office', text: 'Where is the RGO / Resource Generation Office? 🏢', tone: 'neutral' },
  { id: 'icto-helpdesk', text: 'Paano mag-ticket sa ICTO Helpdesk? 🛠️', tone: 'crimson' },
  { id: 'sports-varsity', text: 'How to join BulSU varsity teams? 🏆', tone: 'gold' },
  { id: 'pacesetter', text: 'Paano mag-join sa BulSU Pacesetter? 📰', tone: 'neutral' },
  { id: 'sg-contact', text: 'Saan office ng Student Government? 🏛️', tone: 'crimson' },
  { id: 'gad-center', text: 'Where is the Gender and Development Center? 🤝', tone: 'gold' },
  { id: 'library-lira', text: 'Paano gamitin ang LIRA sa library? 🔍', tone: 'neutral' },
  { id: 'rle-cert', text: 'Paano kumuha ng RLE & Undertaking cert? 🩺', tone: 'crimson' },
  { id: 'cert-enrolled', text: 'How to get Certificate of Enrollment? 📄', tone: 'gold' },
  { id: 'cert-grad', text: 'Saan kukuha ng Certificate of Graduation? 🎓', tone: 'neutral' },
  { id: 'clearance-grad', text: 'Ano-ano pipirma sa graduating clearance? ✅', tone: 'crimson' },
  { id: 'id-validation', text: 'Need ba ng ID validation every sem? 🪪', tone: 'gold' },
  { id: 'suspend-class', text: 'May pasok ba pag Signal No. 1? 🌧️', tone: 'neutral' },
  { id: 'hyflex-mode', text: 'Paano gumagana yung HyFlex classes? 💻', tone: 'crimson' },
  { id: 'nstp-rotc', text: 'CWTS, LTS, o ROTC — ano pinagkaiba? 🎖️', tone: 'gold' },
  { id: 'freshie-tips', text: 'Any tips for incoming BulSU freshies? 🌟', tone: 'neutral' },
  { id: 'finals-sched', text: 'Kailan ang final exams week? 📝', tone: 'crimson' },
  { id: 'sem-break', text: 'Ilang weeks ang semestral break? 😌', tone: 'gold' },
  { id: 'contrib-geary', text: 'Paano mag-suggest ng update sa Geary? 💡', tone: 'neutral' },
];

function hashDateKey(dateKey: string): number {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Deterministically selects `count` unique questions from `AMBIENT_QUESTION_POOL`
 * using the UTC calendar date so SSR and client hydration render identical markup.
 */
export function pickAmbientQuestions(
  count = 6,
  dateKey = new Date().toISOString().slice(0, 10),
): AmbientQuestion[] {
  const poolSize = AMBIENT_QUESTION_POOL.length;
  const clampedCount = Math.max(0, Math.min(count, poolSize));
  const start = hashDateKey(dateKey) % poolSize;
  const step = 7;

  const picked: AmbientQuestion[] = [];
  const seen = new Set<string>();
  for (let i = 0; picked.length < clampedCount && i < poolSize * 2; i++) {
    const candidate = AMBIENT_QUESTION_POOL[(start + i * step) % poolSize];
    if (!seen.has(candidate.id)) {
      seen.add(candidate.id);
      picked.push(candidate);
    }
  }
  return picked;
}

function shuffleQuestions(
  items: readonly AmbientQuestion[],
  rng: () => number = Math.random,
): AmbientQuestion[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Shuffle-without-replacement deck of all 100 ambient questions.
 * Reshuffles automatically after all questions have been drawn and avoids active duplicates.
 */
export function createQuestionDeck(
  pool: readonly AmbientQuestion[] = AMBIENT_QUESTION_POOL,
  rng: () => number = Math.random,
) {
  let deck = shuffleQuestions(pool, rng);

  return {
    next(excludeIds: ReadonlySet<string> = new Set()): AmbientQuestion {
      if (deck.length === 0) {
        deck = shuffleQuestions(pool, rng);
      }

      const idx = deck.findIndex((item) => !excludeIds.has(item.id));
      if (idx !== -1) {
        const [picked] = deck.splice(idx, 1);
        return picked;
      }

      // If remaining items in current deck are all currently visible, reshuffle full pool.
      deck = shuffleQuestions(pool, rng);
      const freshIdx = deck.findIndex((item) => !excludeIds.has(item.id));
      const [picked] = deck.splice(freshIdx !== -1 ? freshIdx : 0, 1);
      return picked;
    },
  };
}
