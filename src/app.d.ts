// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  namespace App {
    // interface Error {}
    interface Locals {
      adminUser?: {
        githubLogin: string;
        role: 'admin' | 'editor';
        avatarUrl?: string;
      };
    }
    // interface PageData {}
    // interface PageState {}
    interface Platform {
      env?: {
        /** Cloudflare Workers AI binding (present only on Cloudflare deployments). */
        AI?: {
          run(model: string, inputs: Record<string, unknown>): Promise<unknown>;
        };
        PUBLIC_TURNSTILE_SITE_KEY?: string;
        TURNSTILE_SECRET_KEY?: string;
        TURSO_DATABASE_URL?: string;
        TURSO_AUTH_TOKEN?: string;
        GITHUB_CLIENT_ID?: string;
        GITHUB_CLIENT_SECRET?: string;
        SESSION_SECRET?: string;
        ADMIN_GITHUB_USERNAMES?: string;
        CLOUDFLARE_ZONE_ID?: string;
        CLOUDFLARE_API_TOKEN?: string;
      };
    }
  }
}

export {};
