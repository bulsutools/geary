import { backfillCanonicalReferences } from '../src/lib/server/directories/backfill';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { getDb } from '../src/lib/server/db';

const db = await getDb();
console.log('Applying Drizzle migrations...');
await migrate(db, { migrationsFolder: './drizzle' });
console.log('Backfilling canonical references...');
await backfillCanonicalReferences();
console.log('Rebuilding ACRE index...');
const { rebuildAcreIndex } = await import('../src/lib/server/directories/acre');
await rebuildAcreIndex();
console.log('Done.');
db.$client.close();
process.exit(0);
