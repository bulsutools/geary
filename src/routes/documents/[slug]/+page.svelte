<script lang="ts">
  import type { PageProps } from './$types';
  import DocumentFaqs from '#lib/components/documents/DocumentFaqs.svelte';
  import DocumentHeader from '#lib/components/documents/DocumentHeader.svelte';
  import DocumentOffice from '#lib/components/documents/DocumentOffice.svelte';
  import DocumentProcedure from '#lib/components/documents/DocumentProcedure.svelte';
  import DocumentRequirements from '#lib/components/documents/DocumentRequirements.svelte';
  import DocumentResources from '#lib/components/documents/DocumentResources.svelte';
  import DocumentSources from '#lib/components/documents/DocumentSources.svelte';
  import DocumentSummary from '#lib/components/documents/DocumentSummary.svelte';
  import SeoHead from '#lib/components/SeoHead.svelte';

  const { data }: PageProps = $props();
  const doc = $derived(data.doc);
  const ogImageUrl = $derived(new URL('/og-image.png', data.siteOrigin).href);
</script>

<SeoHead
  title={`${doc.name} - Documents - Geary`}
  description={doc.shortDescription}
  canonicalUrl={data.documentUrl}
  {ogImageUrl}
  jsonLd={data.jsonLd}
/>

<div class="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
  <div class="space-y-6">
    <DocumentHeader
      name={doc.name}
      shortDescription={doc.shortDescription}
      categoryMeta={data.categoryMeta}
      formattedDate={data.formattedDate}
      freshness={data.freshness}
      verifiedBy={doc.verifiedBy}
    />

    {#if doc.summary}
      <DocumentSummary summary={doc.summary} />
    {/if}

    {#if doc.requirements && doc.requirements.length > 0}
      <DocumentRequirements documentName={doc.name} groups={doc.requirements} />
    {/if}

    {#if doc.steps && doc.steps.length > 0}
      <DocumentProcedure steps={doc.steps} />
    {/if}

    {#if doc.resources && doc.resources.length > 0}
      <DocumentResources resources={doc.resources} />
    {/if}

    {#if doc.issuingOffice}
      <DocumentOffice office={doc.issuingOffice} />
    {/if}

    {#if doc.compiledFaqs && doc.compiledFaqs.length > 0}
      <DocumentFaqs faqs={doc.compiledFaqs} />
    {/if}

    {#if doc.sources && doc.sources.length > 0}
      <DocumentSources sources={doc.sources} />
    {/if}
  </div>
</div>
