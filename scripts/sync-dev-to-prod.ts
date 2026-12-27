/**
 * Sync local dev libSQL server (`sqld`) INTO production Turso (OVERWRITES PROD).
 *
 * WARNING: Destructive on production! Drops and replaces all user tables in prod
 * with the current contents of your local dev database.
 *
 * Usage:
 *   bun run db:sync:dev-to-prod -- --confirm-overwrite-prod
 *
 * Env vars:
 *   DEV_DATABASE_URL         (defaults to http://127.0.0.1:8080)
 *   PROD_TURSO_DATABASE_URL  (defaults to TURSO_DATABASE_URL from .env.local)
 *   PROD_TURSO_AUTH_TOKEN    (defaults to TURSO_AUTH_TOKEN from .env.local)
 */
import { createClient, type Client } from '@libsql/client';
import { defaultDevDatabaseUrl, isLocalDatabaseUrl } from './dev-database';

function normalizeWebUrl(raw: string): string {
  return raw.trim().replace(/^turso:\/\//i, 'https://').replace(/^libsql:\/\//i, 'https://');
}

async function listUserTablesTopologically(client: Client): Promise<string[]> {
  const result = await client.execute(`
    SELECT name FROM sqlite_master
    WHERE type = 'table'
      AND name NOT LIKE 'sqlite_%'
      AND name NOT LIKE '__turso%'
      AND name NOT LIKE '_litestream%'
      AND name NOT LIKE 'libsql_%'
    ORDER BY name
  `);
  const tables = result.rows.map((row) => String(row.name));
  const tableSet = new Set(tables);
  const deps = new Map<string, Set<string>>();

  for (const table of tables) {
    const quoted = `"${table.replace(/"/g, '""')}"`;
    const fks = await client.execute(`PRAGMA foreign_key_list(${quoted})`);
    const parents = new Set<string>();
    for (const fk of fks.rows) {
      const parent = String(fk.table);
      if (parent !== table && tableSet.has(parent)) parents.add(parent);
    }
    deps.set(table, parents);
  }

  const ordered: string[] = [];
  const visited = new Set<string>();
  function visit(t: string) {
    if (visited.has(t)) return;
    visited.add(t);
    for (const parent of deps.get(t) ?? []) visit(parent);
    ordered.push(t);
  }
  for (const t of tables) visit(t);
  return ordered;
}

async function main() {
  const confirmed = process.argv.includes('--confirm-overwrite-prod');
  const devUrl = process.env.DEV_DATABASE_URL ?? defaultDevDatabaseUrl;
  const rawProdUrl = process.env.PROD_TURSO_DATABASE_URL ?? process.env.TURSO_DATABASE_URL;
  const prodToken = process.env.PROD_TURSO_AUTH_TOKEN ?? process.env.TURSO_AUTH_TOKEN;

  if (!isLocalDatabaseUrl(devUrl)) {
    throw new Error(`DEV_DATABASE_URL must point to a local database, got "${devUrl}".`);
  }
  if (!rawProdUrl) {
    throw new Error('Missing PROD_TURSO_DATABASE_URL (or TURSO_DATABASE_URL in .env.local).');
  }
  const prodUrl = normalizeWebUrl(rawProdUrl);
  if (isLocalDatabaseUrl(prodUrl)) {
    throw new Error(`Refusing to treat local URL "${prodUrl}" as production target.`);
  }
  if (prodUrl === normalizeWebUrl(devUrl)) {
    throw new Error('Source (dev) and target (prod) database URLs must be different.');
  }

  console.log('Direction:         DEV -> PROD (OVERWRITES PRODUCTION)');
  console.log(`Reading from dev:  ${devUrl}`);
  console.log(`Writing to prod:   ${new URL(prodUrl).host}`);

  if (!confirmed) {
    console.error('\nAborted. Re-run with --confirm-overwrite-prod to overwrite production Turso.');
    process.exit(1);
  }

  const dev = createClient({ url: devUrl });
  const prod = createClient({ url: prodUrl, authToken: prodToken });

  try {
    const ddl = await dev.execute(`
      SELECT type, name, sql FROM sqlite_master
      WHERE sql IS NOT NULL
        AND name NOT LIKE 'sqlite_%'
        AND name NOT LIKE '__turso%'
        AND name NOT LIKE '_litestream%'
        AND name NOT LIKE 'libsql_%'
      ORDER BY CASE type
        WHEN 'table' THEN 0
        WHEN 'index' THEN 1
        WHEN 'trigger' THEN 2
        ELSE 3
      END, name
    `);

    const tablesToSync = await listUserTablesTopologically(dev);
    if (tablesToSync.length === 0) {
      throw new Error('No user tables found in dev database.');
    }

    const existingProdTables = await listUserTablesTopologically(prod);
    const dropStatements: string[] = [];
    for (const row of ddl.rows) {
      if (row.type === 'trigger') {
        dropStatements.push(`DROP TRIGGER IF EXISTS "${String(row.name).replace(/"/g, '""')}"`);
      }
    }
    for (const table of [...existingProdTables].reverse()) {
      dropStatements.push(`DROP TABLE IF EXISTS "${table.replace(/"/g, '""')}"`);
    }
    for (const table of [...tablesToSync].reverse()) {
      dropStatements.push(`DROP TABLE IF EXISTS "${table.replace(/"/g, '""')}"`);
    }
    if (dropStatements.length > 0) {
      await prod.batch(dropStatements, 'write');
    }

    const ddlByTable = new Map<string, string>();
    for (const row of ddl.rows) {
      if (row.type === 'table') ddlByTable.set(String(row.name), String(row.sql));
    }
    for (const table of tablesToSync) {
      const sql = ddlByTable.get(table);
      if (sql) await prod.execute(sql);
    }
    for (const row of ddl.rows) {
      if (row.type === 'index') {
        await prod.execute(String(row.sql));
      }
    }

    for (const table of tablesToSync) {
      const quoted = `"${table.replace(/"/g, '""')}"`;
      const countRes = await dev.execute(`SELECT count(*) AS n FROM ${quoted}`);
      const total = Number(countRes.rows[0]?.n ?? 0);
      let loaded = 0;

      // Read in small pages so sqld doesn't hit RESPONSE_TOO_LARGE on wide/embedding tables.
      const readPageSize = 50;
      for (let offset = 0; offset < total; offset += readPageSize) {
        const { columns, rows } = await dev.execute({
          sql: `SELECT * FROM ${quoted} LIMIT ? OFFSET ?`,
          args: [readPageSize, offset],
        });
        if (rows.length === 0 || columns.length === 0) break;

        const colList = columns.map((c) => `"${c.replace(/"/g, '""')}"`).join(', ');
        const placeholders = columns.map(() => '?').join(', ');
        const insertSql = `INSERT INTO ${quoted} (${colList}) VALUES (${placeholders})`;

        await prod.batch(
          rows.map((row) => ({
            sql: insertSql,
            args: columns.map((_, idx) => row[idx] ?? null),
          })),
          'write',
        );
        loaded += rows.length;
      }

      console.log(`  ${table}: ${loaded} rows`);
    }

    for (const row of ddl.rows) {
      if (row.type === 'trigger') {
        await prod.execute(String(row.sql));
      }
    }

    console.log(`\nDone. Synced ${tablesToSync.length} tables from DEV into PROD (${new URL(prodUrl).host}).`);
  } finally {
    dev.close();
    prod.close();
  }
}

await main();
