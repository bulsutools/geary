// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  namespace App {
    // interface Error {}
    // interface Locals {}
    // interface PageData {}
    // interface PageState {}
    interface Platform {
      env?: {
        /** Cloudflare Workers AI binding (present only on Cloudflare deployments). */
        AI?: {
          run(model: string, inputs: Record<string, unknown>): Promise<unknown>;
        };
        TURSO_DATABASE_URL?: string;
        TURSO_AUTH_TOKEN?: string;
      };
    }
  }
}

export {};
