import { defineConfig } from 'drizzle-kit';

const url = (process.env.TURSO_DATABASE_URL || 'file:local.db').replace(/^turso:\/\//, 'libsql://');
const authToken = process.env.TURSO_AUTH_TOKEN;

export default defineConfig(
  authToken
    ? {
        schema: './src/lib/server/db/schema.ts',
        out: './drizzle',
        dialect: 'turso',
        dbCredentials: { url, authToken },
      }
    : {
        schema: './src/lib/server/db/schema.ts',
        out: './drizzle',
        dialect: 'sqlite',
        dbCredentials: { url },
      },
);
