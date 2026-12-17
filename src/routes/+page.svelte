<script lang="ts">
  import type { PageProps } from './$types';
  import SearchBar from '#lib/components/SearchBar.svelte';
  import AmbientQuestionBubbles from '#lib/components/AmbientQuestionBubbles.svelte';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import { buildWebsiteJsonLd } from '#lib/seo';
  import { BOOTH_DIRECTORY_ENABLED } from '#lib/event-config';

  const { data }: PageProps = $props();

  const currentEvent = { title: 'ALABFest: BulSUan’s Grand Bazaar', href: '/booths' };

  const canonicalUrl = $derived(new URL('/', data.siteOrigin).href);
  const ogImageUrl = $derived(new URL('/og-image.png', data.siteOrigin).href);
  const websiteJsonLd = $derived(buildWebsiteJsonLd(data.siteOrigin));
</script>

<SeoHead
  title="Geary - The Better BulSU Student Handbook"
  description="Student-managed information portal for BulSUans, by BulSUans."
  {canonicalUrl}
  {ogImageUrl}
  jsonLd={websiteJsonLd}
/>

<section class="relative z-20 flex flex-1 items-center bg-canvas-paper pt-14 pb-6 sm:py-8">
  <AmbientQuestionBubbles />

  <div class="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
    <div class="mx-auto max-w-2xl text-center">
      <h1 class="font-heading text-[1.875rem] sm:text-[2.5rem] font-extrabold leading-[1.15] tracking-[-0.025em] text-ink-primary">
        The Better BulSU Student Handbook
      </h1>

      <p class="mt-4 text-base sm:text-lg leading-relaxed text-ink-secondary">
        Student-managed information portal for BulSUans, by BulSUans.
      </p>

      {#if BOOTH_DIRECTORY_ENABLED}
      <a href={currentEvent.href} class="event-shine relative mt-5 inline-flex max-w-full items-center justify-center gap-2 overflow-hidden rounded-full border border-brand-gold/30 bg-brand-gold/10 px-4 py-2 text-sm text-brand-crimson transition-colors hover:bg-brand-gold/20 motion-safe:active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-crimson">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 shrink-0"><path d="M4 10v10h16V10M3 10l2-6h14l2 6M3 10a2.25 2.25 0 0 0 4.5 0 2.25 2.25 0 0 0 4.5 0 2.25 2.25 0 0 0 4.5 0 2.25 2.25 0 0 0 4.5 0M9 20v-6h6v6" /></svg>
        <span class="font-bold">{currentEvent.title} <span aria-hidden="true">↗</span></span>
      </a>
      {/if}

      <div class="mt-8 sm:mt-10">
        <SearchBar variant="hero" enableGlobalShortcut={true} />
      </div>

      <nav aria-label="Quick links" class="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-3 text-xs sm:gap-x-6 sm:text-sm font-medium text-brand-crimson">
        <a href="/calendar" class="inline-flex items-center gap-1.5 hover:text-brand-crimson-hover hover:underline underline-offset-2">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
          <span>Academic Calendar</span>
          <span aria-hidden="true" class="text-[0.85em] opacity-70">↗</span>
        </a>
        <a href="/map" class="inline-flex items-center gap-1.5 hover:text-brand-crimson-hover hover:underline underline-offset-2">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></svg>
          <span>Campus Map</span>
          <span aria-hidden="true" class="text-[0.85em] opacity-70">↗</span>
        </a>
        <a href="/contribute" class="inline-flex items-center gap-1.5 hover:text-brand-crimson-hover hover:underline underline-offset-2">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
          <span>Contribute</span>
          <span aria-hidden="true" class="text-[0.85em] opacity-70">↗</span>
        </a>
      </nav>
    </div>

  </div>
</section>

<style>
  @media (prefers-reduced-motion: no-preference) {
    .event-shine::after {
      content: '';
      position: absolute;
      inset: 0;
      pointer-events: none;
      background: linear-gradient(110deg, transparent 35%, rgb(255 255 255 / 0.45) 50%, transparent 65%);
      transform: translateX(-150%);
      animation: event-shine 6s ease-in-out infinite;
    }
  }
  @keyframes event-shine {
    0%, 75% { transform: translateX(-150%); }
    100% { transform: translateX(150%); }
  }
</style>
