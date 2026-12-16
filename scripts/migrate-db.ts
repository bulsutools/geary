import { migrate } from 'drizzle-orm/libsql/migrator';
import { getDb } from '../src/lib/server/db';

const db = await getDb();
await migrate(db, { migrationsFolder: './drizzle' });
console.log('Applied Drizzle migrations.');
