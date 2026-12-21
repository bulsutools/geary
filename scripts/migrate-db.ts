import { backfillCanonicalReferences } from '../src/lib/server/directories/backfill';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { getDb } from '../src/lib/server/db';

const db = await getDb();
await migrate(db, { migrationsFolder: './drizzle' });
await backfillCanonicalReferences();
console.log('Applied Drizzle migrations.');
