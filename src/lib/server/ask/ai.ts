export const DEFAULT_CHAT_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
export const DEFAULT_EMBEDDING_MODEL = '@cf/baai/bge-m3';

export interface AiBinding {
  run(model: string, inputs: Record<string, unknown>): Promise<unknown>;
}

export interface AiEnv {
  AI?: AiBinding;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_AI_API_TOKEN?: string;
}

/**
 * Resolve Cloudflare Workers AI binding from:
 * 1. `platform.env.AI` (Cloudflare Workers adapter)
 * 2. Cloudflare Workers AI REST API (works in both dev and production Vercel deploys)
 * 3. `cloudflare:workers` module binding (SvelteKit 3 / adapter-cloudflare v9)
 */
export async function resolveAiBinding(
  platform: App.Platform | undefined,
): Promise<AiBinding | undefined> {
  const env = platform?.env as AiEnv | undefined;
  if (env?.AI) return env.AI;

  const accountId = env?.CLOUDFLARE_ACCOUNT_ID ?? process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = env?.CLOUDFLARE_AI_API_TOKEN ?? process.env.CLOUDFLARE_AI_API_TOKEN;
  if (accountId && token) {
    return {
      async run(model, inputs) {
        const response = await fetch(
          `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(inputs),
          },
        );
        if (!response.ok) {
          throw new Error(`Workers AI request failed with status ${response.status}`);
        }
        if (inputs.stream === true && response.body) {
          return response.body;
        }
        const payload = (await response.json()) as { success?: boolean; result?: unknown };
        if (!payload.success || payload.result === undefined) {
          throw new Error('Workers AI request failed');
        }
        return payload.result;
      },
    };
  }

  try {
    const cfWorkersId = 'cloudflare:workers';
    const mod = (await import(/* @vite-ignore */ cfWorkersId)) as {
      env?: { AI?: AiBinding };
    };
    return mod?.env?.AI;
  } catch {
    return undefined;
  }
}

/** Generate embeddings via Cloudflare Workers AI (`@cf/baai/bge-m3`). */
export async function embedTexts(
  ai: AiBinding,
  texts: string[],
  model = DEFAULT_EMBEDDING_MODEL,
): Promise<number[][]> {
  if (texts.length === 0) return [];
  const result = await ai.run(model, { text: texts });
  if (result && typeof result === 'object' && 'data' in result) {
    const data = (result as { data?: unknown }).data;
    if (Array.isArray(data)) {
      return data.map((vec) => (Array.isArray(vec) ? vec.map(Number) : []));
    }
  }
  throw new Error('Unexpected embedding response shape');
}

export function extractAiText(result: unknown): string {
  if (typeof result === 'string') return result;
  if (result && typeof result === 'object' && 'response' in result) {
    return String((result as { response: unknown }).response ?? '');
  }
  return '';
}
