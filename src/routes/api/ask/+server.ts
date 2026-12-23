import type { RequestHandler } from './$types';
import {
  ASK_NOT_COVERED_SENTINEL,
  buildAskMessages,
  type AskSource,
} from '#lib/ask';
import { ASK_GEARY_ENABLED } from '#lib/event-config';
import { DEFAULT_CHAT_MODEL, extractAiText, resolveAiBinding } from '#lib/server/ask/ai';
import { retrieveHybridSources } from '#lib/server/ask/retriever';
import { routeAskQuery, type AskIntent, type ChatTurn } from '#lib/server/ask/router';
import { checkRateLimit, resolveClientIp } from '#lib/server/rate-limit';
import { logServerError } from '#lib/server/log';

const MAX_QUERY_LENGTH = 500;
const MAX_SOURCES = 8;
const MAX_SOURCE_TEXT = 4000;
const MAX_ANSWER_TOKENS = 700;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function clampString(value: unknown, max: number): string {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function sanitizeSources(raw: unknown): AskSource[] {
  if (!Array.isArray(raw)) return [];
  const sources: AskSource[] = [];
  for (const entry of raw.slice(0, MAX_SOURCES)) {
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;
    const url = clampString(record.url, 300);
    if (
      !url.startsWith('/guides/') &&
      !url.startsWith('/articles/') &&
      !url.startsWith('/documents/') &&
      !url.startsWith('/directories/') &&
      !['/about', '/terms', '/privacy', '/calendar', '/map', '/booths', '/documents', '/directories'].includes(url) &&
      !url.startsWith('/map?') &&
      !url.startsWith('/calendar?') &&
      !url.startsWith('/booths?') &&
      !url.startsWith('/directories/')
    ) {
      continue;
    }
    const n = Number.isInteger(record.n) ? (record.n as number) : sources.length + 1;
    sources.push({
      n: Math.min(Math.max(n, 1), MAX_SOURCES),
      slug: clampString(record.slug, 200),
      title: clampString(record.title, 300),
      url,
      categoryLabel: clampString(record.categoryLabel, 100),
      updatedDate: clampString(record.updatedDate, 20),
      excerpt: clampString(record.excerpt, 500),
      text: clampString(record.text, MAX_SOURCE_TEXT),
    });
  }
  return sources.map((source, index) => ({ ...source, n: index + 1 }));
}

function sanitizeHistory(raw: unknown): ChatTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(-6).flatMap((entry: unknown) => {
    if (!entry || typeof entry !== 'object') return [];
    const turn = entry as Record<string, unknown>;
    const question = clampString(turn.question, MAX_QUERY_LENGTH).trim();
    const answer = clampString(turn.answer, 2000).trim();
    return question && answer ? [{ question, answer }] : [];
  });
}

function formatSseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export const POST: RequestHandler = async ({ request, platform, getClientAddress }) => {
  if (!ASK_GEARY_ENABLED) {
    return jsonResponse({ error: 'Ask Geary is temporarily disabled' }, 503);
  }
  const clientIp = resolveClientIp(request, getClientAddress);
  const rateLimit = checkRateLimit(`ask:${clientIp}`, 20, 60_000);
  if (!rateLimit.allowed) {
    return new Response(
      JSON.stringify({ error: 'Too many requests. Please wait a moment and try again.' }),
      {
        status: 429,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
          'retry-after': String(rateLimit.retryAfterSeconds),
        },
      },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const record = (payload ?? {}) as Record<string, unknown>;
  const query = clampString(record.query, MAX_QUERY_LENGTH).trim();
  if (query.length < 2) {
    return jsonResponse({ error: 'Query must be at least 2 characters' }, 400);
  }

  const ai = await resolveAiBinding(platform);
  if (!ai) {
    return jsonResponse({ error: 'Ask service is not configured' }, 503);
  }

  const history = sanitizeHistory(record.history);
  const currentPath = clampString(record.currentPath, 200).trim() || undefined;
  const legacySources = sanitizeSources(record.sources);
  const wantsStream =
    record.stream === true ||
    request.headers.get('accept')?.includes('text/event-stream') === true;

  let intent: AskIntent = 'search';
  let standaloneQuery = query;
  let sources: AskSource[] = legacySources;
  let mode: 'hybrid' | 'bm25' | 'client' | 'none' = legacySources.length > 0 ? 'client' : 'none';

  // Server-side routing & hybrid retrieval when client does not pass explicit legacy sources.
  if (legacySources.length === 0) {
    const decision = await routeAskQuery(ai, query, history, currentPath);
    intent = decision.intent;
    standaloneQuery = decision.standaloneQuery;

    if (intent === 'search') {
      const retrieved = await retrieveHybridSources(standaloneQuery, {
        ai,
        runtimeEnv: platform?.env,
      });
      sources = retrieved.sources;
      mode = retrieved.mode;
    }
  }

  // If factual search returned no sources at all, avoid calling LLM and return NOT_COVERED cleanly.
  if (intent === 'search' && sources.length === 0) {
    if (wantsStream) {
      const body =
        formatSseEvent('meta', { sources: [], intent, mode, standaloneQuery }) +
        formatSseEvent('done', { answer: ASK_NOT_COVERED_SENTINEL });
      return new Response(body, {
        headers: {
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-store',
        },
      });
    }
    return jsonResponse({
      answer: ASK_NOT_COVERED_SENTINEL,
      sources: [],
      intent,
      mode,
      standaloneQuery,
    });
  }

  const messages = buildAskMessages(query, sources, history, { intent });

  if (wantsStream) {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        controller.enqueue(
          encoder.encode(formatSseEvent('meta', { sources, intent, mode, standaloneQuery })),
        );
        try {
          const result = await ai.run(DEFAULT_CHAT_MODEL, {
            messages,
            max_tokens: MAX_ANSWER_TOKENS,
            temperature: intent === 'chitchat' ? 0.5 : 0.2,
            stream: true,
          });

          if (result instanceof ReadableStream) {
            const reader = (result as ReadableStream<Uint8Array>).getReader();
            let buffer = '';
            let fullAnswer = '';

            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split('\n');
              buffer = lines.pop() ?? '';

              for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed.startsWith('data:')) continue;
                const dataStr = trimmed.slice(5).trim();
                if (!dataStr || dataStr === '[DONE]') continue;
                try {
                  const parsed = JSON.parse(dataStr) as { response?: unknown };
                  const delta = typeof parsed.response === 'string' ? parsed.response : '';
                  if (delta) {
                    fullAnswer += delta;
                    controller.enqueue(encoder.encode(formatSseEvent('token', { text: delta })));
                  }
                } catch {
                  // Ignore malformed partial SSE frame
                }
              }
            }

            const finalAnswer = fullAnswer.trim() || ASK_NOT_COVERED_SENTINEL;
            controller.enqueue(encoder.encode(formatSseEvent('done', { answer: finalAnswer })));
          } else {
            const answer = extractAiText(result).trim() || ASK_NOT_COVERED_SENTINEL;
            controller.enqueue(encoder.encode(formatSseEvent('token', { text: answer })));
            controller.enqueue(encoder.encode(formatSseEvent('done', { answer })));
          }
        } catch (err) {
          logServerError(err, { scope: 'api.ask.stream', route: '/api/ask' });
          controller.enqueue(
            encoder.encode(formatSseEvent('error', { error: 'Answer service unavailable' })),
          );
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-store',
        connection: 'keep-alive',
      },
    });
  }

  try {
    const result = await ai.run(DEFAULT_CHAT_MODEL, {
      messages,
      max_tokens: MAX_ANSWER_TOKENS,
      temperature: intent === 'chitchat' ? 0.5 : 0.2,
    });

    const answer = extractAiText(result).trim() || ASK_NOT_COVERED_SENTINEL;
    return jsonResponse({ answer, sources, intent, mode, standaloneQuery });
  } catch (err) {
    logServerError(err, { scope: 'api.ask', route: '/api/ask' });
    return jsonResponse({ error: 'Answer service unavailable' }, 502);
  }
};

export const fallback: RequestHandler = () =>
  jsonResponse({ error: 'Method not allowed' }, 405);
