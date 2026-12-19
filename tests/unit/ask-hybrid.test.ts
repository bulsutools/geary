import { describe, expect, test } from 'bun:test';
import { cosineSimilarity, rankChunksBm25, reciprocalRankFusion } from '../../src/lib/server/ask/bm25';
import { hashChunkContent, type KnowledgeChunk } from '../../src/lib/server/ask/chunks';
import { retrieveHybridSources } from '../../src/lib/server/ask/retriever';
import { buildAskMessages } from '../../src/lib/ask';

function makeChunk(overrides: Partial<KnowledgeChunk> & Pick<KnowledgeChunk, 'id' | 'sourceSlug' | 'title' | 'text'>): KnowledgeChunk {
  return {
    contentType: 'document',
    url: `/documents/${overrides.sourceSlug}`,
    categoryLabel: 'Document',
    headings: [],
    updatedDate: '2026-12-18',
    excerpt: overrides.text.slice(0, 120),
    contentHash: hashChunkContent(overrides.text),
    ...overrides,
  };
}

const SAMPLE_CHUNKS: KnowledgeChunk[] = [
  makeChunk({
    id: 'doc:tor:overview',
    sourceSlug: 'tor',
    title: 'Transcript of Records (TOR)',
    headings: ['TOR', 'Overview & Fees'],
    text: 'Transcript of Records (TOR) — Fee: ₱100 per page. Processing time: 10 working days.',
  }),
  makeChunk({
    id: 'doc:tor:req',
    sourceSlug: 'tor',
    title: 'Transcript of Records (TOR)',
    headings: ['Requirements'],
    text: 'Submit 1 valid ID and clearance form to the Office of the University Registrar.',
  }),
  makeChunk({
    id: 'doc:tor:steps',
    sourceSlug: 'tor',
    title: 'Transcript of Records (TOR)',
    headings: ['Step-by-step'],
    text: 'Pay the fee at the Cashier Window and claim your record at the Registrar.',
  }),
  makeChunk({
    id: 'guide:shifting',
    sourceSlug: 'shifting',
    contentType: 'guide',
    url: '/guides/shifting',
    categoryLabel: 'Academics',
    title: 'How to Shift Programs',
    headings: ['Eligibility', 'Grades'],
    text: 'Students with failing grades must check college retention rules before shifting programs.',
  }),
  makeChunk({
    id: 'map:cashier',
    sourceSlug: 'map-cashier',
    contentType: 'map',
    url: '/map?building=flores-hall',
    categoryLabel: 'Campus Map',
    title: "Cashier's Office",
    headings: ['Flores Hall', 'Payment'],
    text: "Cashier's Office is located in Flores Hall, Ground Floor. Handles tuition and document payments.",
  }),
];

describe('Ask Geary hybrid retrieval & multi-turn messages', () => {
  test('rankChunksBm25 matches paraphrased and Taglish queries without strict AND', () => {
    const res = rankChunksBm25(SAMPLE_CHUNKS, 'magkano ang bayad para sa transcript', 5);
    expect(res.length).toBeGreaterThan(0);
    expect(res[0].chunk.sourceSlug).toBe('tor');
  });

  test('rankChunksBm25 matches Taglish failing-grade shifting query', () => {
    const res = rankChunksBm25(SAMPLE_CHUNKS, 'pwede ba mag shift kapag may bagsak', 5);
    expect(res.length).toBeGreaterThan(0);
    expect(res[0].chunk.sourceSlug).toBe('shifting');
  });

  test('reciprocalRankFusion combines lexical and vector rankings', async () => {
    const bm25 = rankChunksBm25(SAMPLE_CHUNKS, 'where to pay', 5);
    const vec = [{ chunk: SAMPLE_CHUNKS[4], score: 0.92 }];
    const fused = reciprocalRankFusion([bm25, vec]);
    expect(fused[0].chunk.id).toBe('map:cashier');
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
  });

  test('retrieveHybridSources fuses embeddings and enforces maxPerSource diversity', async () => {
    const embeddings = new Map<string, number[]>([
      ['doc:tor:overview', [1, 0]],
      ['doc:tor:req', [0.95, 0.1]],
      ['doc:tor:steps', [0.9, 0.2]],
      ['map:cashier', [0.4, 0.9]],
    ]);
    const result = await retrieveHybridSources('TOR fee', {
      chunks: SAMPLE_CHUNKS,
      embeddings,
      queryVector: [1, 0],
      maxPerSource: 2,
      maxSources: 4,
    });
    expect(result.mode).toBe('hybrid');
    const torCount = result.sources.filter((s) => s.slug === 'tor').length;
    expect(torCount).toBeLessThanOrEqual(2);
    expect(result.sources[0].n).toBe(1);
  });

  test('buildAskMessages emits native multi-turn user/assistant messages and supports chitchat/clarify', () => {
    const msgs = buildAskMessages(
      'How much is it?',
      [{ n: 1, slug: 'tor', title: 'TOR', url: '/documents/tor', categoryLabel: 'Document', updatedDate: '2026-12-18', excerpt: 'TOR', text: 'Fee: ₱100' }],
      [{ question: 'How do I request a TOR?', answer: 'Go to the Registrar [1].' }],
      { intent: 'search' },
    );
    expect(msgs[0].role).toBe('system');
    expect(msgs[1]).toEqual({ role: 'user', content: 'How do I request a TOR?' });
    expect(msgs[2]).toEqual({ role: 'assistant', content: 'Go to the Registrar [1].' });
    expect(msgs[3].role).toBe('user');

    const chitchat = buildAskMessages('Salamat!', [], [], { intent: 'chitchat' });
    expect(chitchat.at(-1)).toEqual({ role: 'user', content: 'Salamat!' });
  });
});
