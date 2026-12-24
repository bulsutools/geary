<script lang="ts">
  import type { PageProps } from './$types';
  import AcademicCalendar from '#lib/components/AcademicCalendar.svelte';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import type { PublicVerificationChip } from '#lib/freshness';

  const { data }: PageProps = $props();

  const canonicalUrl = $derived(new URL('/calendar', data.siteOrigin).href);
  const ogImageUrl = $derived(new URL('/og-image.png', data.siteOrigin).href);
</script>

<SeoHead
  title={`Academic Calendar (${data.calendar.meta.academicYear}) - Geary`}
  description={`Searchable and filterable Bulacan State University Academic Calendar for ${data.calendar.meta.academicYear}, with academic events and holidays.`}
  {canonicalUrl}
  {ogImageUrl}
/>

<h1 class="sr-only">Academic Calendar</h1>
<AcademicCalendar
  meta={data.calendar.meta}
  events={data.calendar.events}
  relationships={data.relationships}
  turnstileSiteKey={data.turnstileSiteKey}
  reliabilityChip={data.calendar.events.length && data.calendar.events.every((event) => !event.lastVerifiedAt)
    ? ({ kind: 'pending', label: 'Verification pending' } satisfies PublicVerificationChip)
    : null}
/>
