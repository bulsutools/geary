import { DEFAULT_CHAT_MODEL, extractAiText, type AiBinding } from './ai';

export type AskIntent = 'search' | 'chitchat' | 'clarify';

export interface RouteDecision {
  intent: AskIntent;
  standaloneQuery: string;
}

export interface ChatTurn {
  question: string;
  answer: string;
}

const ROUTER_SYSTEM_PROMPT = [
  'You are a query router for Ask Geary, a Bulacan State University (BulSU) student handbook assistant.',
  'Given recent conversation history, the page the student is currently viewing (if any), and their latest message, return ONLY a valid JSON object:',
  '{"intent":"search"|"chitchat"|"clarify","standaloneQuery":"..."}',
  'Rules:',
  '- Use "chitchat" for greetings, thanks, goodbyes, or casual small talk with no BulSU question (e.g., "hi", "salamat!", "who are you?", "how are you?").',
  '- Use "clarify" ONLY when the message is far too vague to search (e.g., just "requirements", "help", "admission", "more details") and cannot be resolved from history or the current page.',
  '- Use "search" for any factual or procedural question about BulSU (English, Filipino, or Taglish), including follow-ups ("how much?", "where do I submit?", "what about transferees?").',
  '- For "search", rewrite standaloneQuery into a clear, self-contained search query by resolving pronouns/references ("it", "this", "that") using history or the current page URL/slug. Keep the core keywords and acronyms (e.g., TOR, LOA, COR, CICT).',
  '- Output raw JSON only, no markdown fences, no commentary.',
].join('\n');

function fastFallbackRoute(query: string): RouteDecision {
  const clean = query.toLowerCase().replace(/[^a-z0-9\s']/g, '').trim().replace(/\s+/g, ' ');
  if (/^(hi|hello|hey|good morning|good afternoon|good evening|thanks|thank you|thank u|salamat|ty|bye|goodbye|see you|how are you|who are you|what are you)$/.test(clean)) {
    return { intent: 'chitchat', standaloneQuery: query };
  }
  return { intent: 'search', standaloneQuery: query };
}

/**
 * Classify user intent and rewrite follow-up questions into standalone search
 * queries using recent conversation history and current page context.
 */
export async function routeAskQuery(
  ai: AiBinding,
  query: string,
  history: readonly ChatTurn[],
  currentPath?: string,
): Promise<RouteDecision> {
  const fallback = fastFallbackRoute(query);
  // Skip extra LLM hop for obvious short greetings when there is no ambiguity.
  if (fallback.intent === 'chitchat') return fallback;

  const recent = history
    .slice(-4)
    .map((t) => `Student: ${t.question}\nAssistant: ${t.answer.slice(0, 300)}`)
    .join('\n');

  const userContent = [
    currentPath ? `Current page path: ${currentPath}` : '',
    recent ? `Recent conversation:\n${recent}` : '',
    `Latest message: ${query}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const result = await ai.run(DEFAULT_CHAT_MODEL, {
      messages: [
        { role: 'system', content: ROUTER_SYSTEM_PROMPT },
        { role: 'user', content: userContent },
      ],
      max_tokens: 120,
      temperature: 0,
    });

    const raw = extractAiText(result)
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '');
    const parsed = JSON.parse(raw) as { intent?: unknown; standaloneQuery?: unknown };
    const intent: AskIntent =
      parsed.intent === 'chitchat' || parsed.intent === 'clarify' || parsed.intent === 'search'
        ? parsed.intent
        : 'search';
    const standaloneQuery =
      typeof parsed.standaloneQuery === 'string' && parsed.standaloneQuery.trim().length > 0
        ? parsed.standaloneQuery.trim()
        : query;

    return { intent, standaloneQuery };
  } catch {
    return fallback;
  }
}
