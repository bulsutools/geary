import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import cloudflare from '@sveltejs/adapter-cloudflare';
import vercel from '@sveltejs/adapter-vercel';
import type { Adapter } from '@sveltejs/kit';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { loadArticlesFromRawMap } from './src/lib/server/markdown.ts';
import { defaultDevDatabaseUrl, isLocalDatabaseUrl } from './scripts/dev-database.ts';

const vercelAdapter = vercel({
  runtime: 'nodejs22.x',
});

const safeVercelAdapter: Adapter = {
  name: vercelAdapter.name,
  supports: vercelAdapter.supports,
  async adapt(builder) {
    try {
      await vercelAdapter.adapt(builder);
    } catch (err) {
      const e = err as NodeJS.ErrnoException;
      const isWindowsSymlinkEperm =
        process.platform === 'win32' &&
        !process.env.VERCEL &&
        !process.env.CI &&
        e?.code === 'EPERM' &&
        e?.syscall === 'symlink';

      if (isWindowsSymlinkEperm) {
        builder.log.warn(
          'Skipped .vercel/output symlink creation on Windows without Developer Mode (EPERM). ' +
            'SvelteKit SSR build (.svelte-kit/output) succeeded; Vercel/Linux CI will emit .vercel/output cleanly.',
        );
        return;
      }
      throw err;
    }
  },
};

const adapter: Adapter =
  process.env.DEPLOY_TARGET === 'cloudflare' ? cloudflare() : safeVercelAdapter;

function validateArticlesPlugin(): Plugin {
  return {
    name: 'geary-validate-articles',
    enforce: 'pre',
    configResolved() {
      const articlesDir = resolve(process.cwd(), 'src/content/articles');
      const files = readdirSync(articlesDir).filter((file) => file.endsWith('.md'));
      const rawMap: Record<string, string> = {};
      for (const file of files) {
        const fullPath = resolve(articlesDir, file);
        rawMap[fullPath] = readFileSync(fullPath, 'utf-8');
      }
      loadArticlesFromRawMap(rawMap);
    },
  };
}

export default defineConfig(({ command, mode, isPreview }) => {
  if (command === 'serve') {
    const localEnv = loadEnv(mode, process.cwd(), '');
    for (const key of [
      'CLOUDFLARE_ACCOUNT_ID',
      'CLOUDFLARE_AI_API_TOKEN',
      'PUBLIC_TURNSTILE_SITE_KEY',
      'TURNSTILE_SECRET_KEY',
      'TURSO_DATABASE_URL',
      'TURSO_AUTH_TOKEN',
      'GITHUB_CLIENT_ID',
      'GITHUB_CLIENT_SECRET',
      'SESSION_SECRET',
      'ADMIN_GITHUB_USERNAMES',
      'CLOUDFLARE_ZONE_ID',
      'CLOUDFLARE_API_TOKEN',
    ]) {
      if (!process.env[key] && localEnv[key]) process.env[key] = localEnv[key];
    }
    if (!isPreview) {
      const configured = process.env.TURSO_DATABASE_URL ?? '';
      const devUrl = isLocalDatabaseUrl(configured) ? configured : localEnv.DEV_DATABASE_URL || defaultDevDatabaseUrl;
      if (!isLocalDatabaseUrl(devUrl)) throw new Error('DEV_DATABASE_URL must point to a local database.');
      process.env.TURSO_DATABASE_URL = devUrl;
      process.env.TURSO_AUTH_TOKEN = '';
    }
  }
  return {
    plugins: [
      validateArticlesPlugin(),
      tailwindcss(),
      sveltekit({
        adapter,
        csp: {
          mode: 'nonce',
          directives: {
            'default-src': ['self'],
            'base-uri': ['self'],
            'object-src': ['none'],
            'frame-ancestors': ['none'],
            'form-action': ['self', 'https://github.com'],
            'frame-src': ['self', 'https://docs.google.com', 'https://challenges.cloudflare.com'],
            'img-src': ['self', 'data:', 'https:'],
            'style-src': ['self', 'unsafe-inline'],
            'script-src': ['self', 'https://cloud.umami.is', 'https://challenges.cloudflare.com'],
            'connect-src': ['self', 'https://cloud.umami.is', 'https://api-gateway.umami.dev'],
          },
        },
      }),
    ],
  };
});
