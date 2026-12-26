# MCP Servers

Geary includes two Model Context Protocol (MCP) servers: a read-only public Worker for students and tools, and a local stdio server for maintainers.

## Public MCP server (read-only)

`mcp/` contains an optional Cloudflare Worker that exposes the handbook to MCP clients (Claude, Cursor, Codex) over Streamable HTTP JSON-RPC. It is read-only, unauthenticated, and serves only the public `/corpus.json` build artifact — no auth, no state, no site runtime.

**Tools:**

- `search_articles(query, category?)`
- `get_article(slug)` (verbatim source Markdown)
- `list_categories()`

**Deploy** (from `mcp/`):

```sh
bunx wrangler deploy
```

`SITE_URL` and `CORPUS_URL` vars in `mcp/wrangler.toml` point the Worker at the corpus; set `CORPUS_URL` to a preview deploy's `/corpus.json` for testing. Point an MCP client at `https://<worker>.<subdomain>.workers.dev/` (or the custom route once provisioned) — POST JSON-RPC `initialize`, then `tools/list` / `tools/call`.

## Local Admin MCP server (stdio)

`scripts/mcp-admin.ts` runs a local stdio JSON-RPC 2.0 MCP server (zero extra dependencies) wrapping `src/lib/server/repositories/admin.ts` with your `.env` / `.env.local` Turso credentials (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, optional `MCP_ADMIN_ACTOR`). Every write preserves Zod validation, Markdown compilation, `admin_audit_logs`, and `invalidatePublicCaches()`.

**Tools:** `get_admin_overview`, `list_articles` / `get_article` / `upsert_article` / `delete_article`, `get_calendar` / `update_calendar_meta` / `upsert_calendar_event` / `delete_calendar_event`, and `get_campus_map` plus building, location, college, park, gate, and path mutations.

**Claude Desktop / local MCP client config:**

```json
{
  "mcpServers": {
    "geary-admin": {
      "command": "bun",
      "args": ["scripts/mcp-admin.ts"],
      "cwd": "/absolute/path/to/geary"
    }
  }
}
```
