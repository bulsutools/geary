<script lang="ts">
  import type { PageProps } from './$types';
  import ArticleLayout from '#lib/components/ArticleLayout.svelte';
  import SeoHead from '#lib/components/SeoHead.svelte';

  const { data }: PageProps = $props();

  const ogImageUrl = $derived(new URL('/og-image.png', data.siteOrigin).href);
</script>

<SeoHead
  title={data.title}
  description={data.preview}
  canonicalUrl={data.articleUrl}
  ogType="article"
  {ogImageUrl}
  ogImageAlt={`${data.title} - Geary BulSU Student Guide`}
  articleMeta={{
    modifiedTime: data.modifiedTime,
    section: data.categoryMeta.title,
  }}
  jsonLd={data.jsonLd}
/>

<ArticleLayout
  guideSlug={data.guideSlug}
  inlineCards={data.inlineCards}
  turnstileSiteKey={data.turnstileSiteKey}
  title={data.title}
  formattedDate={data.formattedDate}
  lastVerifiedAt={data.reliability.lastVerifiedAt}
  chip={data.reliability.chip}
  verifiedBy={data.verifiedBy}
  articleUrl={data.articleUrl}
  categoryMeta={data.categoryMeta}
  headings={data.headings}
  html={data.html}
  sources={data.sources}
  related={data.related}
/>
