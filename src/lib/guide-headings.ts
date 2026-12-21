import type { Token } from 'marked';

export interface MarkdownHeading {
  depth: number;
  slug: string;
  text: string;
}

export function extractPlainText(tokens: readonly Token[] | undefined): string {
  if (!tokens) return '';
  let out = '';
  for (const token of tokens) {
    if ('tokens' in token && Array.isArray(token.tokens) && token.tokens.length > 0) {
      out += extractPlainText(token.tokens);
    } else if ('text' in token && typeof token.text === 'string') {
      out += token.text;
    }
  }
  return out;
}

/** Generate a GitHub-style heading anchor slug with deterministic deduplication. */
export function slugifyHeading(text: string, seen: Map<string, number>): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');

  const normalized = base || 'section';
  const count = seen.get(normalized) ?? 0;
  seen.set(normalized, count + 1);
  return count === 0 ? normalized : `${normalized}-${count}`;
}
