<script lang="ts">
  import type { PageProps } from './$types';
  import Breadcrumbs from '#lib/components/Breadcrumbs.svelte';
  import SeoHead from '#lib/components/SeoHead.svelte';

  const { data }: PageProps = $props();
  const canonicalUrl = $derived(new URL('/about', data.siteOrigin).href);
  const ogImageUrl = $derived(new URL('/og-image.png', data.siteOrigin).href);
</script>

<SeoHead title="About Geary" description="Learn about Geary, its sources, and how to contribute." {canonicalUrl} {ogImageUrl} />

<div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
  <div class="mb-8 max-w-[65ch] border-b border-border-subtle pb-6">
    <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'About' }]} />
    <h1 class="font-heading text-[1.75rem] font-bold leading-[1.2] tracking-[-0.02em] text-ink-primary sm:text-[2.25rem]">About Geary</h1>
  </div>

  <article class="geary-prose">
      <p>Geary is a student handbook that helps BulSU students find information about university life. It brings together guides on enrollment, academic policies, documents, student services, and more.</p>
      <p>You can use Geary to:</p>
      <ul>
        <li><a href="/guides">Browse student guides</a> by category or search for a topic.</li>
        <li>Check the <a href="/calendar">Academic Calendar</a> for university dates and events.</li>
        <li>Explore the <a href="/map">Campus Map</a> to find buildings and the offices inside them.</li>
        <li>Ask Geary a question and follow its sources for more detail.</li>
      </ul>
      <h2>How we maintain information</h2>
      <p>Geary's student guides draw from university documents, official announcements, and other sources listed at the end of each guide. Each student guide shows when it was last updated.</p>
      <h3>Freshness</h3>
      <p>The freshness percentage estimates how recently a student guide was updated. It decreases over time, with a shorter review period for information that may change quickly, such as fees and deadlines. It is a reminder to check for updates, not a measure of accuracy.</p>
      <h3>Verification</h3>
      <p>A “Verified by” chip names a Geary editor or administrator who marked the student guide as verified. Student guides without a chip have not been marked as verified in Geary. Verification does not mean the university has officially endorsed the student guide, and information may change after it was reviewed.</p>
      <p>University procedures, deadlines, and requirements can change. Check the relevant BulSU office or its official announcements for the latest information, especially before submitting an application or request.</p>
      <h2>About Ask Geary</h2>
      <p>Ask Geary uses information from Geary's student guides to answer questions. Its responses link to the student guides they draw from. Read those student guides and their sources when you need the full context.</p>
      <h2>Help improve Geary</h2>
      <p>Found an error, outdated information, or a topic we haven't covered? Visit the <a href="/contribute">Contribute</a> page to help us improve Geary.</p>
      <p>For information about how the site handles data, read the <a href="/privacy">Privacy Policy</a>.</p>
  </article>
</div>
