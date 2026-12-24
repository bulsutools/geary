import { guideCardSlots } from '#lib/guide-card-blocks';

const MARKDOWN_LINK = /\[[^\]]*]\(([^)\s]+)(?:\s+(?:"[^"]*"|'[^']*'))?\)/g;
const HTML_HREF = /\bhref\s*=\s*["']([^"']+)["']/gi;
const BARE_INTERNAL =
  /(?:https?:\/\/(?:www\.)?geary\.bulsu\.tools)?(\/(?:guides|articles|documents|directories)\/[a-z0-9-]+(?:[/?#][^\s"'<>]*)?|\/map\?[^\s"'<>]+|\/calendar\?[^\s"'<>]+)/gi;

const SKIPPED_SCHEME = /^(?:mailto|tel|javascript|data|vbscript):/i;

function addHref(hrefs: Set<string>, raw: string | undefined) {
  const href = raw?.trim().replace(/[)\].,;:*]+$/g, '');
  if (!href || href.startsWith('#') || SKIPPED_SCHEME.test(href)) return;
  hrefs.add(href);
}

/** Deterministic URL extraction from Markdown, HTML, and stored href fields. No title or fuzzy matching. */
export function collectInternalHrefs(text: string): string[] {
  if (!text) return [];
  const hrefs = new Set<string>();
  for (const { card } of guideCardSlots(text)) addHref(hrefs, card?.href);
  for (const match of text.matchAll(MARKDOWN_LINK)) addHref(hrefs, match[1]);
  for (const match of text.matchAll(HTML_HREF)) addHref(hrefs, match[1]);
  for (const match of text.matchAll(BARE_INTERNAL)) addHref(hrefs, match[0]);
  return [...hrefs];
}

export function collectHrefsFromJson(value: unknown, hrefs = new Set<string>()): string[] {
  if (typeof value === 'string') {
    for (const href of collectInternalHrefs(value)) hrefs.add(href);
    if (value.startsWith('/') || /geary\.bulsu\.tools/i.test(value)) addHref(hrefs, value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectHrefsFromJson(item, hrefs);
  } else if (value && typeof value === 'object') {
    for (const item of Object.values(value)) collectHrefsFromJson(item, hrefs);
  }
  return [...hrefs];
}
