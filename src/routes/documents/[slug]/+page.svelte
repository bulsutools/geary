<script lang="ts">
  import ContributionDialog from '#lib/components/ContributionDialog.svelte';
  import ContributionPrompt from '#lib/components/ContributionPrompt.svelte';
  import type { PageProps } from './$types';
  import DocumentFaqs from '#lib/components/documents/DocumentFaqs.svelte';
  import DocumentHeader from '#lib/components/documents/DocumentHeader.svelte';
  import DocumentOffice from '#lib/components/documents/DocumentOffice.svelte';
  import DocumentProcedure from '#lib/components/documents/DocumentProcedure.svelte';
  import DocumentRequirements from '#lib/components/documents/DocumentRequirements.svelte';
  import DocumentResources from '#lib/components/documents/DocumentResources.svelte';
  import DocumentSources from '#lib/components/documents/DocumentSources.svelte';
  import DocumentSummary from '#lib/components/documents/DocumentSummary.svelte';
  import DirectoryRelatedRecords from '#lib/components/DirectoryRelatedRecords.svelte';
  import SeoHead from '#lib/components/SeoHead.svelte';

  let contributionOpen = $state(false);
  let contributionTrigger: HTMLElement | undefined = $state();
  function suggestEdit(event: MouseEvent) {
    contributionTrigger = event.currentTarget as HTMLElement;
    contributionOpen = true;
  }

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
      onSuggest={suggestEdit}
      name={doc.name}
      shortDescription={doc.shortDescription}
      categoryMeta={data.categoryMeta}
      formattedDate={data.formattedDate}
      pageUrl={data.documentUrl}
      lastVerifiedAt={data.reliability.lastVerifiedAt}
      chip={data.reliability.chip}
      verifiedBy={data.reliability.verifiedBy ?? undefined}
    />

    {#if doc.summary}
      <DocumentSummary summary={doc.summary} officeLocation={data.summaryLocation} />
    {/if}

    {#if doc.requirements && doc.requirements.length > 0}
      {#key doc.slug}
        <DocumentRequirements documentName={doc.name} groups={doc.requirements} />
      {/key}
    {/if}

    {#if doc.steps && doc.steps.length > 0}
      <DocumentProcedure steps={doc.steps} locationParts={data.stepLocations} />
    {/if}

    {#if doc.resources && doc.resources.length > 0}
      <DocumentResources resources={doc.resources} />
    {/if}

    {#if doc.issuingOffice}
      <DocumentOffice office={doc.issuingOffice} locationParts={data.officeLocation} />
    {/if}

    {#if doc.compiledFaqs && doc.compiledFaqs.length > 0}
      <DocumentFaqs faqs={doc.compiledFaqs} />
    {/if}

    <DirectoryRelatedRecords actions={data.related} variant="document" />

    {#if doc.sources && doc.sources.length > 0}
      <DocumentSources sources={doc.sources} />
    {/if}
    <ContributionPrompt kind="document" onSuggest={suggestEdit} />
  </div>
</div>

{#key doc.slug}
<ContributionDialog bind:open={contributionOpen} context={{ type: 'document', slug: doc.slug, title: doc.name }} siteKey={data.turnstileSiteKey} returnFocus={contributionTrigger} />
{/key}
