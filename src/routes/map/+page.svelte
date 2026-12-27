<script lang="ts">
  import type { PageProps } from './$types';
  import CampusMap from '#lib/components/CampusMap.svelte';
  import SeoHead from '#lib/components/SeoHead.svelte';

  const { data }: PageProps = $props();

  const campus = $derived(data.map.campus);
  const canonicalUrl = $derived.by(() => {
    const u = new URL('/map', data.siteOrigin);
    if (campus.id !== 'main') u.searchParams.set('campus', campus.id);
    return u.href;
  });
  const ogImageUrl = $derived(new URL('/og-image.png', data.siteOrigin).href);
  const seoDescription = $derived(
    campus.id === 'main'
      ? 'Interactive 2D map of Bulacan State University Malolos Main Campus. Search offices, clinics, libraries, and student facilities to see which building they are in.'
      : `Interactive 2D map of Bulacan State University ${campus.name} (${campus.municipality}).`,
  );
</script>

<SeoHead
  title={`${campus.name} - Geary`}
  description={seoDescription}
  {canonicalUrl}
  {ogImageUrl}
/>

<h1 class="sr-only">{campus.name}</h1>
<CampusMap map={data.map} locationDocuments={data.locationDocuments} relationships={data.relationships} officeContacts={data.officeContacts} turnstileSiteKey={data.turnstileSiteKey} />
