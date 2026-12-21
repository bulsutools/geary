export type GuideCardBlock = { href: string; label?: string };

export function parseGuideCardBlock(value: string): GuideCardBlock | undefined {
  try {
    const item = JSON.parse(value);
    if (typeof item?.href !== 'string' || item.href.length > 1000 || !item.href.startsWith('/') || item.href.startsWith('//')) return;
    return { href: item.href, ...(typeof item.label === 'string' && item.label.trim() ? { label: item.label.trim().slice(0, 200) } : {}) };
  } catch {
    return;
  }
}

export function readGuideCardBlock(encoded: string) {
  try { return parseGuideCardBlock(decodeURIComponent(encoded)); } catch { return; }
}

export function* guideCardSlots(html: string) {
  for (const match of html.matchAll(/<div data-geary-card="([^"]+)"><\/div>/g)) {
    yield { encoded: match[1]!, card: readGuideCardBlock(match[1]!), start: match.index, end: match.index + match[0].length };
  }
}
