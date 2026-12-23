<script lang="ts">
  import { page } from '$app/state';
  import SeoHead from '#lib/components/SeoHead.svelte';

  const siteOrigin = $derived(
    (page.data as { siteOrigin?: string } | undefined)?.siteOrigin ?? page.url.origin,
  );
  const ogImageUrl = $derived(new URL('/og-image.png', siteOrigin).href);
  const isNotFound = $derived(page.status === 404);
  const isUnavailable = $derived(page.status === 503);

  const heading = $derived(isNotFound ? '404' : isUnavailable ? '503' : String(page.status));
  const title = $derived(
    isNotFound
      ? 'Page Not Found - Geary'
      : isUnavailable
        ? 'Temporarily Unavailable - Geary'
        : 'Error - Geary',
  );
  const description = $derived(
    isNotFound
      ? "We couldn't find that page."
      : isUnavailable
        ? 'Geary is temporarily having trouble loading this page. Please try again in a moment.'
        : 'Something went wrong.',
  );
</script>

<SeoHead {title} {description} {ogImageUrl} noindex={true} />

<div class="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-14 sm:px-6 sm:py-20 text-center">
  <h1 class="font-heading text-[1.75rem] sm:text-[2.25rem] font-bold leading-[1.2] text-ink-primary">
    {heading}
  </h1>

  <p class="mt-3 text-base text-ink-secondary">
    {description}
  </p>

  <div class="mt-8 flex flex-wrap items-center justify-center gap-3">
    {#if isUnavailable}
      <button
        type="button"
        onclick={() => location.reload()}
        class="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-lg bg-brand-crimson-solid px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity"
      >
        Try Again
      </button>
    {/if}
    <a
      href="/"
      class={isUnavailable
        ? 'inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border-default bg-surface-card px-5 py-2.5 text-sm font-semibold text-ink-primary hover:bg-canvas-paper transition-colors'
        : 'inline-flex min-h-[44px] items-center justify-center rounded-lg bg-brand-crimson-solid px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity'}
    >
      Back to Home
    </a>
  </div>
</div>
