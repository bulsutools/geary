import { getDb, type DbEnv } from '#lib/server/db';
import { knowledgeChunks } from '#lib/server/db/schema';
import { ASK_MAX_PER_ARTICLE, ASK_MAX_SOURCES, type AskSource } from '#lib/ask';
import { embedTexts, type AiBinding } from './ai';
import { cosineSimilarity, rankChunksBm25, reciprocalRankFusion, type ScoredChunk } from './bm25';
import { buildKnowledgeChunks, type KnowledgeChunk } from './chunks';

interface CachedCorpus {
  chunks: KnowledgeChunk[];
  embeddings: Map<string, number[]>;
  loadedAt: number;
}

const CORPUS_TTL_MS = 5 * 60 * 1000;
let cachedCorpus: CachedCorpus | null = null;

export function invalidateAskCorpusCache(): void {
  cachedCorpus = null;
}

function parseJsonArray<T>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

/**
 * Load knowledge chunks + embeddings from Turso `knowledge_chunks` if populated,
 * otherwise fall back to building chunks live from the repositories (BM25-only).
 */
export async function loadAskCorpus(runtimeEnv?: DbEnv): Promise<CachedCorpus> {
  if (cachedCorpus && Date.now() - cachedCorpus.loadedAt < CORPUS_TTL_MS) {
    return cachedCorpus;
  }

  const embeddings = new Map<string, number[]>();
  try {
    const db = await getDb(runtimeEnv);
    const rows = await db.select().from(knowledgeChunks);
    if (rows.length > 0) {
      const chunks: KnowledgeChunk[] = rows.map((row) => {
        if (row.embeddingJson) {
          const vec = parseJsonArray<number>(row.embeddingJson);
          if (vec.length > 0) embeddings.set(row.id, vec);
        }
        return {
          id: row.id,
          sourceSlug: row.sourceSlug,
          contentType: row.contentType as KnowledgeChunk['contentType'],
          title: row.title,
          url: row.url,
          categoryLabel: row.categoryLabel,
          headings: parseJsonArray<string>(row.headingsJson),
          updatedDate: row.updatedDate,
          excerpt: row.excerpt,
          text: row.text,
          contentHash: row.contentHash,
        };
      });
      cachedCorpus = { chunks, embeddings, loadedAt: Date.now() };
      return cachedCorpus;
    }
  } catch {
    // Table may not exist yet before migration or embeddings sync — fall back cleanly.
  }

  const chunks = await buildKnowledgeChunks(runtimeEnv);
  cachedCorpus = { chunks, embeddings, loadedAt: Date.now() };
  return cachedCorpus;
}

export interface RetrieveOptions {
  maxSources?: number;
  maxPerSource?: number;
  ai?: AiBinding;
  runtimeEnv?: DbEnv;
  /** Optional preloaded chunks for unit tests. */
  chunks?: readonly KnowledgeChunk[];
  /** Optional preloaded embeddings for unit tests. */
  embeddings?: ReadonlyMap<string, readonly number[]>;
  /** Optional precomputed query vector for unit tests. */
  queryVector?: readonly number[];
}

function selectDiverseSources(ranked: readonly ScoredChunk[], maxSources: number, maxPerSource: number): AskSource[] {
  const perSource = new Map<string, number>();
  const selected: ScoredChunk[] = [];

  for (const entry of ranked) {
    if (selected.length >= maxSources) break;
    const count = perSource.get(entry.chunk.sourceSlug) ?? 0;
    if (count >= maxPerSource) continue;
    perSource.set(entry.chunk.sourceSlug, count + 1);
    selected.push(entry);
  }

  return selected.map((entry, idx) => ({
    n: idx + 1,
    slug: entry.chunk.sourceSlug,
    title: entry.chunk.title,
    url: entry.chunk.url,
    categoryLabel: entry.chunk.categoryLabel,
    updatedDate: entry.chunk.updatedDate,
    excerpt: entry.chunk.excerpt,
    text: entry.chunk.text,
  }));
}

/**
 * Hybrid lexical (BM25 + BulSU/Taglish synonyms) + semantic (bge-m3 cosine)
 * retriever fused via Reciprocal Rank Fusion (RRF). Degrades cleanly to
 * BM25-only whenever embeddings or AI binding are unavailable.
 */
export async function retrieveHybridSources(
  query: string,
  options: RetrieveOptions = {},
): Promise<{ sources: AskSource[]; mode: 'hybrid' | 'bm25' }> {
  const maxSources = options.maxSources ?? ASK_MAX_SOURCES;
  const maxPerSource = options.maxPerSource ?? ASK_MAX_PER_ARTICLE;

  const corpus = options.chunks
    ? { chunks: options.chunks, embeddings: options.embeddings ?? new Map<string, readonly number[]>() }
    : await loadAskCorpus(options.runtimeEnv);

  const bm25Ranked = rankChunksBm25(corpus.chunks, query, 24);

  let vectorRanked: ScoredChunk[] = [];
  if (corpus.embeddings.size > 0 && (options.queryVector || options.ai)) {
    try {
      const qVec = options.queryVector ?? (await embedTexts(options.ai!, [query]))[0];
      if (qVec && qVec.length > 0) {
        const candidates: ScoredChunk[] = [];
        for (const chunk of corpus.chunks) {
          const vec = corpus.embeddings.get(chunk.id);
          if (!vec) continue;
          const sim = cosineSimilarity(qVec, vec);
          if (sim >= 0.25) {
            candidates.push({ chunk, score: sim });
          }
        }
        candidates.sort((a, b) => b.score - a.score);
        vectorRanked = candidates.slice(0, 24);
      }
    } catch {
      // Embedding lookup failed — continue with BM25 results.
    }
  }

  if (vectorRanked.length > 0) {
    const fused = reciprocalRankFusion([bm25Ranked, vectorRanked]);
    return {
      sources: selectDiverseSources(fused, maxSources, maxPerSource),
      mode: 'hybrid',
    };
  }

  return {
    sources: selectDiverseSources(bm25Ranked, maxSources, maxPerSource),
    mode: 'bm25',
  };
}
