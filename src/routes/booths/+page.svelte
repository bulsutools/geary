<script lang="ts">
  import { booths, boothCategories, boothAreas } from '../../data/foundation-booths';
  import { BOOTH_DIRECTORY_ENABLED } from '#lib/event-config';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import type { PageProps } from './$types';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { flip } from 'svelte/animate';
  import { fade } from 'svelte/transition';
  import { Dialog, Select, Toggle } from 'bits-ui';
  const { data }: PageProps = $props();
  let query = $state('');
  let searchInput: HTMLInputElement | undefined = $state();
  let searchFocused = $state(false);
  $effect(() => {
    if (!searchFocused || !window.matchMedia('(max-width: 767px)').matches) return;
    const viewport = window.visualViewport;
    const reveal = (force = false) => {
      if (!searchInput || document.activeElement !== searchInput) return;
      const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
      if (force || searchInput.getBoundingClientRect().bottom > bottom - 24) {
        searchInput.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'instant' : 'smooth' });
      }
    };
    const frame = requestAnimationFrame(() => reveal(true));
    const onViewportChange = () => reveal();
    viewport?.addEventListener('resize', onViewportChange);
    viewport?.addEventListener('scroll', onViewportChange);
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener('resize', onViewportChange);
      viewport?.removeEventListener('scroll', onViewportChange);
    };
  });
  $effect(() => { query = page.url.searchParams.get('q') ?? ''; });
  let category = $state('All');
  let area = $state('All');
  const areaMapLinks: Record<string, string> = {
    'Lover’s Lane': '/map?area=lovers-lane',
    'Federizo Grounds': '/map?building=federizo-hall',
    'Pimentel Grounds': '/map?building=pimentel-hall',
    'Heroes Park & CBEA Grounds': '/map?building=cbea-building&location=cbea',
    'CHTM Grounds': '/map?building=chtm-building&location=chtm',
    'CIT Grounds': '/map?building=alvarado-hall&location=cit',
    'CSSP Grounds': '/map?building=mendoza-hall&location=cssp',
    'Natividad Hall Grounds': '/map?building=natividad-hall&location=coe',
    'In front of the CCJE LSC Office - CSSP Grounds': '/map?building=ccje-building&location=ccje',
    'Valencia Hall': '/map?building=valencia-hall',
  };
  let reducedMotion = $state(true);
  const featuredBooth = $derived(booths[data.featuredBoothIndex]);
  let selectedBooth = $state<(typeof booths)[number] | null>(null);
  let confirmOpen = $state(false);
  let creditsOpen = $state(false);
  function confirmBooth(event: MouseEvent, booth: (typeof booths)[number]) {
    event.preventDefault();
    selectedBooth = booth;
    confirmOpen = true;
  }
  let categoryScroll: HTMLDivElement | undefined = $state();
  let canScrollLeft = $state(false);
  let canScrollRight = $state(false);
  function updateCategoryScroll() {
    if (!categoryScroll) return;
    canScrollLeft = categoryScroll.scrollLeft > 1;
    canScrollRight = categoryScroll.scrollLeft + categoryScroll.clientWidth < categoryScroll.scrollWidth - 1;
  }
  $effect(() => {
    const element = categoryScroll;
    if (!element) return;
    const observer = new ResizeObserver(updateCategoryScroll);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    updateCategoryScroll();
    return () => observer.disconnect();
  });
  onMount(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { reducedMotion = preference.matches; };
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  });
  const search = $derived(query.trim().toLocaleLowerCase());
  function inCategory(booth: (typeof booths)[number], value: string) {
    return value === 'All' || booth.category === value || booth.discoveryCategories.includes(value);
  }
  const matches = $derived(booths.filter((booth) => (area === 'All' || booth.area === area) && inCategory(booth, category) && (!search || `${booth.name} ${booth.description} ${booth.category} ${booth.discoveryCategories.join(' ')}`.toLocaleLowerCase().includes(search))).sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })));
  function clearFilters() { query = ''; category = 'All'; area = 'All'; }
</script>

<SeoHead title="ALABFest: BulSUan’s Grand Bazaar" description={BOOTH_DIRECTORY_ENABLED ? 'Find booths and designated areas at ALABFest.' : 'Foundation Week 2026 has ended.'} noindex={!BOOTH_DIRECTORY_ENABLED} canonicalUrl={new URL('/booths', data.siteOrigin).href} ogImageUrl={new URL('/og-image.png', data.siteOrigin).href} />
{#if BOOTH_DIRECTORY_ENABLED}
<div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
  <h1 class="font-heading text-3xl font-bold text-ink-primary">ALABFest: BulSUan’s Grand Bazaar <button type="button" onclick={() => creditsOpen = true} aria-label="View credits" class="ml-1 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border-strong bg-surface-card align-middle hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson">
    <svg aria-hidden="true" viewBox="0 0 8 8" class="h-6 w-6" fill="#ec4899" shape-rendering="crispEdges"><path d="M1 1h2v1h2V1h2v1h1v3H7v1H6v1H5v1H3V7H2V6H1V5H0V2h1z" /></svg>
  </button></h1>
  <p class="mt-2 text-sm text-ink-secondary">December 1–4, 2026</p>
  {#if featuredBooth}
    <section class="mt-8" aria-labelledby="featured-booth-heading">
      <h2 id="featured-booth-heading" class="font-heading text-xl font-bold text-ink-primary">Featured Booth</h2>
      <!-- svelte-ignore a11y_no_static_element_interactions: Only links have click handlers. -->
      <svelte:element this={featuredBooth.url ? "a" : "div"} href={featuredBooth.url || undefined} target={featuredBooth.url ? "_blank" : undefined} rel={featuredBooth.url ? "noopener noreferrer" : undefined} onclick={featuredBooth.url ? (event: MouseEvent) => confirmBooth(event, featuredBooth) : undefined} class="group mt-4 flex flex-col rounded-xl border border-border-subtle bg-surface-card p-5 transition-colors hover:border-brand-crimson motion-safe:active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-brand-crimson">
        <span class="mb-2 text-xs font-semibold text-brand-crimson">{featuredBooth.category}</span>
        <h3 class="flex items-start justify-between gap-2 font-heading text-base font-semibold leading-snug text-ink-primary group-hover:text-brand-crimson"><span>{featuredBooth.name}</span>{#if featuredBooth.url}<span aria-hidden="true" class="shrink-0 text-ink-muted">↗</span>{/if}</h3>
        <p class="mt-2 text-sm leading-relaxed text-ink-secondary">{featuredBooth.description}</p>
        <p class="mt-auto pt-4 text-xs text-ink-muted">{featuredBooth.area}</p>
        {#if featuredBooth.url}<span class="sr-only">Opens booth page in a new tab</span>{/if}
      </svelte:element>
    </section>
  {/if}
  <h2 class="mt-8 font-heading text-xl font-bold text-ink-primary">Explore Booths</h2>
  <div class="mt-4 flex flex-col gap-3 sm:flex-row">
    <label class="flex-1"><span class="sr-only">Search booths</span><input type="search" bind:this={searchInput} bind:value={query} onfocus={() => { searchFocused = true; }} onblur={() => { searchFocused = false; }} placeholder="Search booths..." class="h-11 w-full rounded-lg border border-border-strong bg-surface-card px-4 text-sm text-ink-primary" /></label>
    <Select.Root type="single" bind:value={area}>
      <Select.Trigger aria-label="Filter by area" class="flex h-11 w-full items-center justify-between gap-3 rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary sm:w-auto">
        {area === 'All' ? 'All areas' : area}<span aria-hidden="true">⌄</span>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content sideOffset={6} class="booth-menu z-50 max-h-72 min-w-[var(--bits-select-anchor-width)] overflow-y-auto rounded-xl border border-border-subtle bg-surface-card p-1.5 shadow-lg">
          {#each ['All', ...boothAreas] as item (item)}
            <Select.Item value={item} label={item === 'All' ? 'All areas' : item} class="cursor-pointer rounded-lg px-3 py-2 text-sm text-ink-primary data-highlighted:bg-surface-subtle data-selected:font-semibold data-selected:text-brand-crimson">{item === 'All' ? 'All areas' : item}</Select.Item>
          {/each}
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  </div>
  {#if areaMapLinks[area]}
    <a href={areaMapLinks[area]} class="mt-3 inline-block text-sm font-semibold text-brand-crimson hover:underline">Show {area} on the map ↗</a>
  {/if}
  <div class="mt-4 flex items-stretch border-b border-border-subtle" role="group" aria-label="Browse booths by category">
    {#if canScrollLeft}<button type="button" aria-label="Scroll categories left" onclick={() => categoryScroll?.scrollBy({ left: -200, behavior: reducedMotion ? 'instant' : 'smooth' })} class="shrink-0 px-2 text-ink-secondary hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson">‹</button>{/if}
    <div bind:this={categoryScroll} onscroll={updateCategoryScroll} class="category-scroll min-w-0 flex-1 overflow-x-auto">
      <div class="flex w-max min-w-full items-stretch gap-6 sm:gap-8">
        {#each ['All', ...boothCategories] as item}
          <Toggle.Root pressed={category === item} onPressedChange={() => category = item} class={`motion-safe:transition-transform motion-safe:duration-150 motion-safe:active:scale-[0.98] shrink-0 border-b-2 px-0.5 py-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-crimson ${category === item ? 'border-brand-crimson text-brand-crimson' : 'border-transparent text-ink-secondary hover:text-ink-primary'}`}>
            {item}
          </Toggle.Root>
        {/each}
      </div>
    </div>
    {#if canScrollRight}<button type="button" aria-label="Scroll categories right" onclick={() => categoryScroll?.scrollBy({ left: 200, behavior: reducedMotion ? 'instant' : 'smooth' })} class="shrink-0 px-2 text-ink-secondary hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson">›</button>{/if}
  </div>
  <p class="mt-3 text-sm text-ink-secondary">Showing {matches.length} of {booths.length}</p>
  <section class="mt-8" aria-label="Booths">
    {#if matches.length}
      <div class="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {#each matches as booth (booth.name)}
          <!-- svelte-ignore a11y_no_static_element_interactions: Only links have click handlers. -->
          <svelte:element this={booth.url ? "a" : "div"} href={booth.url || undefined} target={booth.url ? "_blank" : undefined} rel={booth.url ? "noopener noreferrer" : undefined} onclick={booth.url ? (event: MouseEvent) => confirmBooth(event, booth) : undefined} animate:flip={{ duration: reducedMotion ? 0 : 200 }} in:fade={{ duration: reducedMotion ? 0 : 180 }} class="group flex flex-col rounded-xl border border-border-subtle bg-surface-card p-5 transition-colors hover:border-brand-crimson motion-safe:active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-brand-crimson">
            <span class="mb-2 text-xs font-semibold text-brand-crimson">{booth.category}</span>
            <h3 class="flex items-start justify-between gap-2 font-heading text-base font-semibold leading-snug text-ink-primary group-hover:text-brand-crimson"><span>{booth.name}</span>{#if booth.url}<span aria-hidden="true" class="shrink-0 text-ink-muted">↗</span>{/if}</h3>
            <p class="mt-2 text-sm leading-relaxed text-ink-secondary">{booth.description}</p>
            <p class="mt-auto pt-4 text-xs text-ink-muted">{booth.area}</p>
            {#if booth.url}<span class="sr-only">Opens booth page in a new tab</span>{/if}
          </svelte:element>
        {/each}
      </div>
    {:else}
      <p class="mt-4 text-sm text-ink-secondary">No booths match your search and filters.</p>
      <button type="button" onclick={clearFilters} class="mt-2 text-sm font-semibold text-brand-crimson hover:underline">Clear filters</button>
    {/if}
  </section>

</div>

<Dialog.Root bind:open={creditsOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="booth-overlay fixed inset-0 z-50 bg-black/50" />
    <Dialog.Content class="booth-dialog fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border-subtle bg-surface-card p-6 text-ink-primary shadow-2xl">
      <Dialog.Title class="font-heading text-lg font-bold">Credits</Dialog.Title>
      <Dialog.Description class="mt-2 text-sm text-ink-secondary">With thanks to BM Kent de Jesus of CICT LSC for helping gather and organize booth information, and to the BulSU Student Government for providing it 🩷🩷🩷</Dialog.Description>
      <div class="mt-6 flex justify-end"><Dialog.Close class="rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-crimson">Much love</Dialog.Close></div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<Dialog.Root bind:open={confirmOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="booth-overlay fixed inset-0 z-50 bg-black/50" />
    <Dialog.Content class="booth-dialog fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border-subtle bg-surface-card p-6 text-ink-primary shadow-2xl">
      <Dialog.Title class="font-heading text-lg font-bold">Visit booth page?</Dialog.Title>
      <Dialog.Description class="mt-2 text-sm text-ink-secondary">You’re about to open {selectedBooth?.name}’s page in a new tab.</Dialog.Description>
      <div class="mt-6 flex justify-end gap-2">
        <Dialog.Close class="rounded-lg border border-border-strong px-4 py-2 text-sm font-semibold text-ink-primary hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson">Cancel</Dialog.Close>
        <a href={selectedBooth?.url} target="_blank" rel="noopener noreferrer" onclick={() => confirmOpen = false} class="rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-crimson">Confirm</a>
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

{:else}
  <div class="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
    <h1 class="font-heading text-3xl font-bold text-ink-primary">ALABFest: BulSUan’s Grand Bazaar</h1>
    <p class="mt-4 text-ink-secondary">Foundation Week 2026 has ended. Thank you for exploring ALABFest with Geary!</p>
    <a href="/" class="mt-6 inline-block font-semibold text-brand-crimson hover:underline">Go to home page</a>
  </div>
{/if}

<style>
  @media (prefers-reduced-motion: no-preference) {
    :global(.booth-menu[data-state="open"]), :global(.booth-dialog[data-state="open"]) { animation: booth-enter 160ms ease-out; }
    :global(.booth-menu[data-state="closed"]), :global(.booth-dialog[data-state="closed"]) { animation: booth-exit 120ms ease-in; }
    :global(.booth-overlay[data-state="open"]) { animation: booth-fade-in 160ms ease-out; }
    :global(.booth-overlay[data-state="closed"]) { animation: booth-fade-out 120ms ease-in; }
  }
  @keyframes booth-enter { from { opacity: 0; scale: .97; } to { opacity: 1; scale: 1; } }
  @keyframes booth-exit { from { opacity: 1; scale: 1; } to { opacity: 0; scale: .97; } }
  @keyframes booth-fade-in { from { opacity: 0; } to { opacity: 1; } }
  @keyframes booth-fade-out { from { opacity: 1; } to { opacity: 0; } }

  .category-scroll { scrollbar-width: none; }
  .category-scroll::-webkit-scrollbar { display: none; }
</style>
