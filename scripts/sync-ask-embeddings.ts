import { notInArray } from 'drizzle-orm';
import { getDb } from '../src/lib/server/db';
import { knowledgeChunks } from '../src/lib/server/db/schema';
import { embedTexts, resolveAiBinding } from '../src/lib/server/ask/ai';
import { buildKnowledgeChunks } from '../src/lib/server/ask/chunks';

const BATCH_SIZE = 24;

const ai = await resolveAiBinding(undefined);
if (!ai) {
  console.error('Missing Cloudflare Workers AI credentials (CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_AI_API_TOKEN).');
  process.exit(1);
}

const db = await getDb();
const chunks = await buildKnowledgeChunks();
const existingRows = await db
  .select({ id: knowledgeChunks.id, contentHash: knowledgeChunks.contentHash, embeddingJson: knowledgeChunks.embeddingJson })
  .from(knowledgeChunks);
const existingMap = new Map(existingRows.map((row) => [row.id, row]));

const toEmbed = chunks.filter((chunk) => {
  const existing = existingMap.get(chunk.id);
  return !existing || existing.contentHash !== chunk.contentHash || !existing.embeddingJson;
});

console.log(`Total chunks: ${chunks.length}. New/changed needing embedding: ${toEmbed.length}.`);

const now = new Date().toISOString();
for (let i = 0; i < toEmbed.length; i += BATCH_SIZE) {
  const batch = toEmbed.slice(i, i + BATCH_SIZE);
  const embeddings = await embedTexts(
    ai,
    batch.map((c) => c.text),
  );

  for (let j = 0; j < batch.length; j++) {
    const chunk = batch[j];
    const embedding = embeddings[j] ?? [];
    await db
      .insert(knowledgeChunks)
      .values({
        id: chunk.id,
        sourceSlug: chunk.sourceSlug,
        contentType: chunk.contentType,
        title: chunk.title,
        url: chunk.url,
        categoryLabel: chunk.categoryLabel,
        headingsJson: JSON.stringify(chunk.headings),
        updatedDate: chunk.updatedDate,
        excerpt: chunk.excerpt,
        text: chunk.text,
        contentHash: chunk.contentHash,
        embeddingJson: embedding.length > 0 ? JSON.stringify(embedding) : null,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: knowledgeChunks.id,
        set: {
          sourceSlug: chunk.sourceSlug,
          contentType: chunk.contentType,
          title: chunk.title,
          url: chunk.url,
          categoryLabel: chunk.categoryLabel,
          headingsJson: JSON.stringify(chunk.headings),
          updatedDate: chunk.updatedDate,
          excerpt: chunk.excerpt,
          text: chunk.text,
          contentHash: chunk.contentHash,
          embeddingJson: embedding.length > 0 ? JSON.stringify(embedding) : null,
          updatedAt: now,
        },
      });
  }
  console.log(`Embedded ${Math.min(i + BATCH_SIZE, toEmbed.length)}/${toEmbed.length}`);
}

const activeIds = chunks.map((c) => c.id);
if (activeIds.length > 0) {
  await db.delete(knowledgeChunks).where(notInArray(knowledgeChunks.id, activeIds));
}

// Sanity check sample count
const finalCount = await db.select({ id: knowledgeChunks.id }).from(knowledgeChunks);
console.log(`Sync complete. Stored chunks: ${finalCount.length}`);
