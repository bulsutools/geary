export type BubbleTone = 'neutral' | 'crimson' | 'gold';

export interface AmbientQuestion {
  id: string;
  text: string;
  tone: BubbleTone;
}

export const AMBIENT_QUESTION_POOL: readonly AmbientQuestion[] = [
  { id: 'tor', text: 'How do I request my TOR?', tone: 'neutral' },
  { id: 'calendar-start', text: 'When does enrollment start?', tone: 'crimson' },
  { id: 'registrar-map', text: 'Where is the registrar?', tone: 'gold' },
  { id: 'shifting', text: 'How do I shift programs?', tone: 'neutral' },
  { id: 'lost-id', text: 'How do I get my student ID?', tone: 'crimson' },
  { id: 'honors', text: 'Can I graduate with honors?', tone: 'gold' },
  { id: 'scholarships', text: 'How do I apply for scholarships?', tone: 'neutral' },
  { id: 'atbulsu', text: 'What are the admission requirements?', tone: 'crimson' },
  { id: 'cog', text: 'How do I request my COG?', tone: 'gold' },
  { id: 'add-drop', text: 'How do I add or drop subjects?', tone: 'neutral' },
  { id: 'good-moral', text: 'Where do I get Good Moral?', tone: 'crimson' },
  { id: 'loa', text: 'How do I file a Leave of Absence?', tone: 'gold' },
  { id: 'transfer', text: 'How do I transfer to BulSU?', tone: 'neutral' },
  { id: 'failing', text: 'What happens if I fail a subject?', tone: 'crimson' },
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

  const picked: AmbientQuestion[] = [];
  for (let i = 0; i < clampedCount; i++) {
    picked.push(AMBIENT_QUESTION_POOL[(start + i) % poolSize]);
  }
  return picked;
}
