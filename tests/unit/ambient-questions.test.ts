import { describe, expect, test } from 'bun:test';
import {
  AMBIENT_QUESTION_POOL,
  createQuestionDeck,
  pickAmbientQuestions,
  type BubbleTone,
} from '../../src/lib/ambient-questions';

const VALID_TONES = new Set<BubbleTone>(['neutral', 'crimson', 'gold']);

describe('AmbientQuestionPool', () => {
  test('contains 100 unique, valid questions', () => {
    expect(AMBIENT_QUESTION_POOL.length).toBe(100);

    const ids = new Set<string>();
    const texts = new Set<string>();
    for (const item of AMBIENT_QUESTION_POOL) {
      expect(item.id.trim().length).toBeGreaterThan(0);
      expect(item.text.trim().length).toBeGreaterThan(0);
      expect(VALID_TONES.has(item.tone)).toBe(true);
      expect(ids.has(item.id)).toBe(false);
      expect(texts.has(item.text)).toBe(false);
      ids.add(item.id);
      texts.add(item.text);
    }
  });

  test('pickAmbientQuestions returns deterministic unique questions per UTC dateKey', () => {
    const first = pickAmbientQuestions(8, '2026-12-17');
    const second = pickAmbientQuestions(8, '2026-12-17');
    expect(first).toEqual(second);
    expect(first).toHaveLength(8);
    expect(new Set(first.map((q) => q.id)).size).toBe(8);

    const nextDay = pickAmbientQuestions(8, '2026-12-18');
    expect(nextDay).toHaveLength(8);
    expect(nextDay.map((q) => q.id)).not.toEqual(first.map((q) => q.id));
  });

  test('createQuestionDeck draws all 100 without replacement before reshuffling and avoids excluded IDs', () => {
    const deck = createQuestionDeck();
    const drawn = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const q = deck.next();
      expect(drawn.has(q.id)).toBe(false);
      drawn.add(q.id);
    }
    expect(drawn.size).toBe(100);

    const excluded = new Set(AMBIENT_QUESTION_POOL.slice(0, 8).map((q) => q.id));
    const next = deck.next(excluded);
    expect(excluded.has(next.id)).toBe(false);
  });
});
