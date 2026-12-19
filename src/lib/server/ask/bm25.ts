import type { KnowledgeChunk } from './chunks';

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'can', 'do', 'does', 'for',
  'from', 'get', 'has', 'have', 'how', 'i', 'in', 'is', 'it', 'its', 'me', 'my',
  'of', 'on', 'or', 'please', 'tell', 'the', 'there', 'this', 'that', 'these',
  'those', 'to', 'was', 'we', 'what', 'when', 'where', 'which', 'who', 'why',
  'with', 'you', 'your',
  // Common Filipino filler words
  'ang', 'at', 'ba', 'din', 'ko', 'kung', 'lang', 'mga', 'na', 'ng', 'naman',
  'ni', 'po', 'rin', 'sa', 'si', 'yung', 'ung',
]);

/** Bidirectional BulSU/Taglish synonym groups (lowercased base terms). */
const SYNONYM_GROUPS: ReadonlyArray<readonly string[]> = [
  ['tor', 'transcript', 'records'],
  ['loa', 'leave', 'absence'],
  ['cog', 'grades', 'grade', 'grading'],
  ['cor', 'registration', 'enrollment', 'enroll'],
  ['fee', 'fees', 'cost', 'price', 'payment', 'pay', 'bayad', 'magkano', 'tuition'],
  ['requirement', 'requirements', 'req', 'reqs', 'kailangan', 'needed', 'document', 'documents'],
  ['location', 'building', 'office', 'room', 'floor', 'saan', 'san', 'nasaan', 'where'],
  ['step', 'steps', 'process', 'procedure', 'apply', 'request', 'paano', 'pano', 'how'],
  ['fail', 'failed', 'failing', 'bagsak', 'singko', 'deficiency'],
  ['shift', 'shifting', 'transfer'],
  ['drop', 'dropping', 'withdraw', 'withdrawal'],
  ['scholarship', 'scholarships', 'iskolar', 'financial', 'grant'],
  ['id', 'identification', 'school-id', 'lost'],
  ['graduation', 'graduate', 'graduating', 'clearance'],
  ['calendar', 'schedule', 'deadline', 'dates', 'kailan'],
  ['org', 'orgs', 'organization', 'organizations', 'club', 'clubs'],
  ['program', 'programs', 'course', 'courses', 'degree', 'major'],
  ['library', 'book', 'books', 'borrow'],
  ['clinic', 'medical', 'health', 'doctor'],
  ['cashier', 'treasurer', 'receipt', 'or'],
  ['registrar', 'records', 'certification', 'certificate'],
];

const SYNONYM_MAP = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  for (const term of group) {
    const existing = SYNONYM_MAP.get(term) ?? [];
    for (const peer of group) {
      if (peer !== term && !existing.includes(peer)) existing.push(peer);
    }
    SYNONYM_MAP.set(term, existing);
  }
}

/** Lightweight suffix stemmer for English search terms. */
function stemToken(token: string): string {
  if (token.length <= 3) return token;
  if (token.endsWith('ies') && token.length > 4) return `${token.slice(0, -3)}y`;
  if (token.endsWith('ing') && token.length > 5) return token.slice(0, -3);
  if (token.endsWith('ed') && token.length > 4) return token.slice(0, -2);
  if (token.endsWith('es') && token.length > 4 && /(ch|sh|s|x|z)es$/.test(token)) {
    return token.slice(0, -2);
  }
  if (token.endsWith('s') && !token.endsWith('ss')) return token.slice(0, -1);
  return token;
}

export function tokenizeForBm25(text: string): string[] {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const filtered = words.filter((w) => w.length > 1 && !STOP_WORDS.has(w));
  return (filtered.length > 0 ? filtered : words).map(stemToken);
}

/** Expand query tokens with exact + stemmed BulSU/Taglish synonyms (lower weight). */
export function expandQueryTokens(query: string): Array<{ term: string; weight: number }> {
  const rawWords = (query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 1);
  const meaningful = rawWords.filter((w) => !STOP_WORDS.has(w));
  const baseWords = meaningful.length > 0 ? meaningful : rawWords;

  const weighted = new Map<string, number>();
  const add = (term: string, weight: number) => {
    const stemmed = stemToken(term);
    if (!stemmed) return;
    const prev = weighted.get(stemmed) ?? 0;
    if (weight > prev) weighted.set(stemmed, weight);
  };

  for (const w of baseWords) {
    add(w, 1.0);
    const syns = SYNONYM_MAP.get(w) ?? SYNONYM_MAP.get(stemToken(w));
    if (syns) {
      for (const s of syns) add(s, 0.55);
    }
  }

  return Array.from(weighted.entries()).map(([term, weight]) => ({ term, weight }));
}

export interface ScoredChunk {
  chunk: KnowledgeChunk;
  score: number;
}

/**
 * Rank knowledge chunks with BM25 (IDF-weighted, length-normalized), boosting
 * title and heading matches and supporting synonym expansion without strict AND.
 */
export function rankChunksBm25(
  chunks: readonly KnowledgeChunk[],
  query: string,
  topK = 24,
): ScoredChunk[] {
  const queryTerms = expandQueryTokens(query);
  if (queryTerms.length === 0 || chunks.length === 0) return [];

  const n = chunks.length;
  const docFreq = new Map<string, number>();
  const termCountsList: Array<Map<string, number>> = [];
  const docLengths: number[] = [];

  let totalLen = 0;
  for (const chunk of chunks) {
    // Repeat title/headings to boost structural relevance cleanly.
    const weightedText = `${chunk.title} ${chunk.title} ${chunk.headings.join(' ')} ${chunk.text}`;
    const tokens = tokenizeForBm25(weightedText);
    const counts = new Map<string, number>();
    for (const t of tokens) {
      counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    termCountsList.push(counts);
    docLengths.push(tokens.length);
    totalLen += tokens.length;

    for (const qt of queryTerms) {
      if (counts.has(qt.term)) {
        docFreq.set(qt.term, (docFreq.get(qt.term) ?? 0) + 1);
      }
    }
  }

  const avgDl = totalLen / Math.max(n, 1);
  const k1 = 1.2;
  const b = 0.75;
  const lowerQuery = query.trim().toLowerCase();

  const scored: ScoredChunk[] = [];
  for (let i = 0; i < n; i++) {
    const counts = termCountsList[i];
    const dl = docLengths[i];
    let score = 0;

    for (const qt of queryTerms) {
      const tf = counts.get(qt.term) ?? 0;
      if (tf === 0) continue;
      const df = docFreq.get(qt.term) ?? 0;
      const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
      const tfNorm = (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (dl / Math.max(avgDl, 1))));
      score += idf * tfNorm * qt.weight;
    }

    if (score > 0 && lowerQuery.length >= 3 && chunks[i].title.toLowerCase().includes(lowerQuery)) {
      score += 2.0;
    }

    if (score > 0) {
      scored.push({ chunk: chunks[i], score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.chunk.title.localeCompare(b.chunk.title));
  return scored.slice(0, topK);
}

/** Combine multiple ranked lists using Reciprocal Rank Fusion (RRF). */
export function reciprocalRankFusion(
  rankings: ReadonlyArray<readonly ScoredChunk[]>,
  k = 60,
): ScoredChunk[] {
  const byId = new Map<string, { chunk: KnowledgeChunk; score: number }>();
  for (const list of rankings) {
    list.forEach((entry, rank) => {
      const prev = byId.get(entry.chunk.id);
      const add = 1 / (k + rank + 1);
      if (prev) {
        prev.score += add;
      } else {
        byId.set(entry.chunk.id, { chunk: entry.chunk, score: add });
      }
    });
  }
  return Array.from(byId.values()).sort((a, b) => b.score - a.score);
}

export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
