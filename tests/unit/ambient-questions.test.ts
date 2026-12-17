import { describe, expect, test } from 'bun:test';
import {
  AMBIENT_QUESTION_POOL,
  pickAmbientQuestions,
  type BubbleTone,
} from '../../src/lib/ambient-questions';

const VALID_TONES = new Set<BubbleTone>(['neutral', 'crimson', 'gold']);

describe('AmbientQuestionPool', () => {
  test('contains 10-15 unique, valid questions', () => {
    expect(AMBIENT_QUESTION_POOL.length).toBeGreaterThanOrEqual(10);
    expect(AMBIENT_QUESTION_POOL.length).toBeLessThanOrEqual(15);

    const ids = new Set<string>();
    for (const item of AMBIENT_QUESTION_POOL) {
      expect(item.id.trim().length).toBeGreaterThan(0);
      expect(item.text.trim().length).toBeGreaterThan(0);
      expect(VALID_TONES.has(item.tone)).toBe(true);
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);
    }
  });

  test('pickAmbientQuestions returns deterministic unique questions per UTC dateKey', () => {
    const first = pickAmbientQuestions(6, '2026-12-17');
    const second = pickAmbientQuestions(6, '2026-12-17');
    expect(first).toEqual(second);
    expect(first).toHaveLength(6);
    expect(new Set(first.map((q) => q.id)).size).toBe(6);

    const nextDay = pickAmbientQuestions(6, '2026-12-18');
    expect(nextDay).toHaveLength(6);
    expect(nextDay.map((q) => q.id)).not.toEqual(first.map((q) => q.id));
  });
});
