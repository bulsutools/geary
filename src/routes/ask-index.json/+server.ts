import type { RequestHandler } from './$types';
import { parseFragment, type DefaultTreeAdapterMap } from 'parse5';
import { CACHE_HEADERS } from '#lib/server/cache';
import { getAllArticles, getDynamicCategoryBySlug } from '#lib/server/content';
import { buildAskChunks, type AskIndexItem } from '#lib/ask';
import aboutPage from '../about/+page.svelte?raw';
import termsPage from '../terms/+page.svelte?raw';
import privacyPage from '../privacy/+page.svelte?raw';

let cachedAskIndex: AskIndexItem[] | null = null;

/** Serialize the full article corpus into chunked ask-evidence passages (SW-INT-07). */
function buildAskIndex(): AskIndexItem[] {
  if (cachedAskIndex) {
    return cachedAskIndex;
  }

  const articles: AskIndexItem[] = getAllArticles().map((article) => {
    const categoryMeta = getDynamicCategoryBySlug(article.data.category);

    return {
      slug: article.slug,
      title: article.data.title,
      excerpt: article.preview,
      category: article.data.category,
      categoryLabel: categoryMeta?.title ?? article.data.category,
      headings: article.headings
        .filter((h) => h.depth === 2 || h.depth === 3)
        .map((h) => h.text),
      updatedDate: article.data.updatedDate.toISOString().slice(0, 10),
      url: `/articles/${article.slug}`,
      chunks: buildAskChunks(article.body),
    };
  });

  const pages = [
    { slug: 'geary-about', title: 'About Geary', url: '/about', raw: aboutPage, date: '' },
    { slug: 'geary-terms', title: 'Terms of Service - Geary', url: '/terms', raw: termsPage, date: '' },
    { slug: 'geary-privacy', title: 'Privacy Policy - Geary', url: '/privacy', raw: privacyPage, date: '' },
  ];
  const staticPages: AskIndexItem[] = pages.map((page) => {
    const content = page.raw.match(/<article class="geary-prose">([\s\S]*?)<\/article>/)?.[1];
    if (!content) throw new Error(`Missing article content for ${page.url}`);
    const fragment = parseFragment(content);
    const headings: string[] = [];
    function extractText(node: DefaultTreeAdapterMap['childNode'] | DefaultTreeAdapterMap['documentFragment']): string {
      if ('value' in node) return node.value;
      if (!('childNodes' in node)) return '';
      const text = node.childNodes.map(extractText).join('');
      if ('tagName' in node && (node.tagName === 'h2' || node.tagName === 'h3')) {
        headings.push(text.trim());
        return `\n\n## ${text.trim()}\n\n`;
      }
      return 'tagName' in node && ['p', 'li', 'ul', 'ol'].includes(node.tagName) ? `${text}\n\n` : text;
    }
    const text = extractText(fragment).replace(/[ \t]+/g, ' ').trim();
    return { slug: page.slug, title: page.title, excerpt: `Information about Geary: ${page.title}`, category: 'geary', categoryLabel: 'About Geary', headings, updatedDate: page.date, url: page.url, chunks: buildAskChunks(text) };
  });
  cachedAskIndex = [...articles, ...staticPages];
  return cachedAskIndex;
}

export const GET: RequestHandler = () => {
  const items = buildAskIndex();

  return new Response(JSON.stringify(items), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...CACHE_HEADERS,
    },
  });
};
