import { eq, sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/libsql/migrator';
import journal from '../drizzle/meta/_journal.json';
import { getDb } from '../src/lib/server/db';
import { seedState } from '../src/lib/server/db/schema';
import { pendingAcreRebuild } from '../src/lib/server/directories/sync-references';
import { backfillCanonicalReferences } from '../src/lib/server/directories/backfill';

// Only exempt reviewed migrations that leave ACRE's inputs and relationships intact.
const migrationsWithoutReferences = new Set([
  '0035_resource_freshness',
  '0036_remove_freshness_and_verification',
  '0037_resource_categories',
  '0038_map_labels',
  '0039_review_state',
  '0040_multi_campus_map',
  '0041_campus_approach_roads',
  '0042_campus_road_connections',
  '0043_clean_directory_column_keys',
]);

const db = await getDb();
try {
  const tables = await db.all<{ name: string }>(sql`
    SELECT name FROM sqlite_master WHERE type = 'table'
    AND name IN ('__drizzle_migrations', 'cross_feature_state')
  `);
  const hasTable = (name: string) => tables.some((table) => table.name === name);
  const latest = hasTable('__drizzle_migrations')
    ? await db.get<{ applied: number | null }>(sql`SELECT max(created_at) AS applied FROM __drizzle_migrations`)
    : undefined;
  const pending = journal.entries.filter((entry) => entry.when > Number(latest?.applied ?? 0));
  const needsRebuild = process.argv.includes('--rebuild-acre')
    || pending.some((entry) => !migrationsWithoutReferences.has(entry.tag));

  // Record the work before migrating so an interrupted push can resume it.
  if (needsRebuild && hasTable('cross_feature_state')) {
    await db.insert(seedState).values({ id: pendingAcreRebuild }).onConflictDoNothing();
  }

  console.log('Applying Drizzle migrations...');
  await migrate(db, { migrationsFolder: './drizzle' });
  console.log('Backfilling canonical references...');
  await backfillCanonicalReferences(undefined, db);
  const [queued] = await db.select().from(seedState).where(eq(seedState.id, pendingAcreRebuild));
  if (needsRebuild || queued) {
    console.log('Rebuilding ACRE index...');
    const { rebuildAcreIndex } = await import('../src/lib/server/directories/acre');
    const { failures } = await rebuildAcreIndex(undefined, db);
    if (failures.length) throw new Error(`ACRE failed to index ${failures.length} resources. Retry db:push.`);
  } else {
    console.log('Skipping ACRE rebuild: no cross-reference changes.');
  }
  console.log('Done.');
} finally {
  db.$client.close();
}
