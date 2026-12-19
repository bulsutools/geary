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

<section class="relative z-20 grid flex-1 grid-cols-1 grid-rows-[minmax(3.5rem,1fr)_auto_minmax(3rem,1fr)] bg-canvas-paper md:flex md:items-center md:py-8">
  <AmbientQuestionBubbles />

  <div class="relative z-10 col-start-1 row-start-2 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
    <div class="mx-auto max-w-2xl text-center">
      <div class="mx-auto flex w-fit items-center justify-center gap-3.5 text-left">
        <svg aria-hidden="true" viewBox="0 0 32 32" class="hero-logo-intro h-11 w-11 shrink-0 sm:h-14 sm:w-14">
          <g fill="var(--color-brand-crimson)">
            <rect x="13" y="2" width="6" height="28" rx="1.5" />
            <rect x="13" y="2" width="6" height="28" rx="1.5" transform="rotate(45 16 16)" />
            <rect x="13" y="2" width="6" height="28" rx="1.5" transform="rotate(90 16 16)" />
            <rect x="13" y="2" width="6" height="28" rx="1.5" transform="rotate(135 16 16)" />
            <circle cx="16" cy="16" r="10.5" />
          </g>
          <circle cx="16" cy="16" r="6.5" fill="var(--color-brand-gold)" />
          <circle cx="16" cy="16" r="3.4" fill="var(--color-canvas-paper)" />
        </svg>
        <div class="overflow-hidden py-5 -my-5">
          <h1 class="hero-title-intro font-heading text-[1.875rem] sm:text-[2.5rem] font-extrabold leading-[1.15] tracking-[-0.025em] text-ink-primary">
            The Better BulSU<br />Student Handbook
          </h1>
        </div>
      </div>

      <p class="hero-subtitle-intro mt-4 text-base sm:text-lg leading-relaxed text-ink-secondary">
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

      <nav aria-label="Quick links" class="mt-6 flex flex-col items-center gap-y-2.5 sm:gap-y-3 text-xs sm:text-sm font-medium text-brand-crimson">
        <div class="flex flex-wrap justify-center gap-x-4 gap-y-2 sm:gap-x-6">
          <a href="/guides" class="inline-flex items-center gap-1.5 hover:text-brand-crimson-hover hover:underline underline-offset-2">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0"><path d="M6 3h9l4 4v14H6z M14 3v5h5 M9 12h7 M9 16h7" /></svg>
            <span>Student Guides</span>
            <span aria-hidden="true" class="text-[0.85em] opacity-70">↗</span>
          </a>
          <a href="/documents" class="inline-flex items-center gap-1.5 hover:text-brand-crimson-hover hover:underline underline-offset-2">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z M14 2v4a2 2 0 0 0 2 2h4 M9 13h6 M9 17h6" /></svg>
            <span>Documents</span>
            <span aria-hidden="true" class="text-[0.85em] opacity-70">↗</span>
          </a>
          <a href="/directories" class="inline-flex items-center gap-1.5 hover:text-brand-crimson-hover hover:underline underline-offset-2">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75" /></svg>
            <span>Directories</span>
            <span aria-hidden="true" class="text-[0.85em] opacity-70">↗</span>
          </a>
        </div>
        <div class="flex flex-wrap justify-center gap-x-4 gap-y-2 sm:gap-x-6">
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
        </div>
      </nav>
    </div>

  </div>
</section>

<style>
  @media (prefers-reduced-motion: no-preference) {
    .hero-logo-intro {
      --logo-center-x: 285%;
      animation: hero-logo-intro 3.2s linear 1 both;
    }

    .hero-title-intro {
      animation: hero-title-intro 3.2s linear 1 both;
    }

    .hero-subtitle-intro {
      animation: hero-subtitle-intro 3.2s linear 1 both;
    }

    @media (min-width: 640px) {
      .hero-logo-intro {
        --logo-center-x: 310%;
      }
    }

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
  @keyframes hero-logo-intro {
    0%, 4% {
      opacity: 0;
      transform: translateX(var(--logo-center-x)) translateY(-56px) scale(0.95) rotate(0deg);
      animation-timing-function: cubic-bezier(0.55, 0.055, 0.675, 0.19);
    }
    16% {
      opacity: 1;
      transform: translateX(var(--logo-center-x)) translateY(0) scaleX(1.06) scaleY(0.94) rotate(0deg);
      animation-timing-function: cubic-bezier(0.215, 0.61, 0.355, 1);
    }
    22% {
      opacity: 1;
      transform: translateX(var(--logo-center-x)) translateY(-14px) scaleX(0.98) scaleY(1.03) rotate(0deg);
      animation-timing-function: cubic-bezier(0.55, 0.055, 0.675, 0.19);
    }
    27% {
      opacity: 1;
      transform: translateX(var(--logo-center-x)) translateY(0) scaleX(1.02) scaleY(0.98) rotate(0deg);
      animation-timing-function: cubic-bezier(0.215, 0.61, 0.355, 1);
    }
    30% {
      opacity: 1;
      transform: translateX(var(--logo-center-x)) translateY(-4px) scale(1) rotate(0deg);
      animation-timing-function: cubic-bezier(0.55, 0.055, 0.675, 0.19);
    }
    34% {
      opacity: 1;
      transform: translateX(var(--logo-center-x)) translateY(0) scale(1) rotate(0deg);
      animation-timing-function: cubic-bezier(0.45, 0, 0.2, 1);
    }
    58%, 100% {
      opacity: 1;
      transform: translateX(0) translateY(0) scale(1) rotate(-360deg);
    }
  }
  @keyframes hero-title-intro {
    0%, 54% {
      opacity: 0;
      transform: translateX(-100%) translateY(0);
      animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    }
    55% {
      opacity: 1;
      transform: translateX(-100%) translateY(0);
      animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    }
    74%, 79% {
      opacity: 1;
      transform: translateX(0) translateY(0);
      animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
    }
    83% {
      opacity: 1;
      transform: translateX(0) translateY(-12px);
      animation-timing-function: cubic-bezier(0.55, 0.055, 0.675, 0.19);
    }
    88% {
      opacity: 1;
      transform: translateX(0) translateY(18px);
      animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    }
    95%, 100% {
      opacity: 1;
      transform: translateX(0) translateY(0);
    }
  }
  @keyframes hero-subtitle-intro {
    0%, 86% {
      opacity: 0;
      transform: translateY(-22px);
      animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    }
    92% {
      opacity: 1;
      transform: translateY(16px);
      animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    }
    96% {
      opacity: 1;
      transform: translateY(-3px);
      animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    }
    100% {
      opacity: 1;
      transform: translateY(0);
    }
  }
  @keyframes event-shine {
    0%, 75% { transform: translateX(-150%); }
    100% { transform: translateX(150%); }
  }
</style>
