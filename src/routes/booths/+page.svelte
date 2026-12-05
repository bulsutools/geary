<script lang="ts">
  import { booths, boothCategories, boothAreas } from '../../data/foundation-booths';
  import { BOOTH_DIRECTORY_ENABLED } from '#lib/event-config';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import type { PageProps } from './$types';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { flip } from 'svelte/animate';
  import { fade } from 'svelte/transition';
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
  let confirmDialog = $state<HTMLDialogElement>(undefined!);
  let creditsDialog = $state<HTMLDialogElement>(undefined!);
  function confirmBooth(event: MouseEvent, booth: (typeof booths)[number]) {
    event.preventDefault();
    selectedBooth = booth;
    confirmDialog.showModal();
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
  <h1 class="font-heading text-3xl font-bold text-ink-primary">ALABFest: BulSUan’s Grand Bazaar <button type="button" onclick={() => creditsDialog.showModal()} aria-label="View credits" class="ml-1 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border-strong bg-surface-card align-middle hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson">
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
    <label><span class="sr-only">Filter by area</span><select bind:value={area} class="h-11 w-full rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary sm:w-auto"><option value="All">All areas</option>{#each boothAreas as item}<option value={item}>{item}</option>{/each}</select></label>
  </div>
  {#if areaMapLinks[area]}
    <a href={areaMapLinks[area]} class="mt-3 inline-block text-sm font-semibold text-brand-crimson hover:underline">Show {area} on the map ↗</a>
  {/if}
  <div class="mt-4 flex items-stretch border-b border-border-subtle" role="group" aria-label="Browse booths by category">
    {#if canScrollLeft}<button type="button" aria-label="Scroll categories left" onclick={() => categoryScroll?.scrollBy({ left: -200, behavior: reducedMotion ? 'instant' : 'smooth' })} class="shrink-0 px-2 text-ink-secondary hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson">‹</button>{/if}
    <div bind:this={categoryScroll} onscroll={updateCategoryScroll} class="category-scroll min-w-0 flex-1 overflow-x-auto">
      <div class="flex w-max min-w-full items-stretch gap-6 sm:gap-8">
        {#each ['All', ...boothCategories] as item}
          <button type="button" aria-pressed={category === item} onclick={() => category = item} class={`shrink-0 border-b-2 px-0.5 py-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-crimson ${category === item ? 'border-brand-crimson text-brand-crimson' : 'border-transparent text-ink-secondary hover:text-ink-primary'}`}>
            {item}
          </button>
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

<dialog bind:this={creditsDialog} aria-labelledby="credits-title" aria-describedby="credits-description" class="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-border-subtle bg-surface-card p-6 text-ink-primary shadow-2xl backdrop:bg-black/50">
  <h2 id="credits-title" class="font-heading text-lg font-bold">Credits</h2>
  <p id="credits-description" class="mt-2 text-sm text-ink-secondary">With thanks to BM Kent de Jesus of CICT LSC for helping gather and organize booth information, and to the BulSU Student Government for providing it 🩷🩷🩷</p>
  <div class="mt-6 flex justify-end">
    <button type="button" onclick={() => creditsDialog.close()} class="rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-crimson">Much love</button>
  </div>
</dialog>

<dialog bind:this={confirmDialog} onclose={() => { selectedBooth = null; }} aria-labelledby="booth-dialog-title" aria-describedby="booth-dialog-description" class="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-border-subtle bg-surface-card p-6 text-ink-primary shadow-2xl backdrop:bg-black/50">
  <h2 id="booth-dialog-title" class="font-heading text-lg font-bold">Visit booth page?</h2>
  <p id="booth-dialog-description" class="mt-2 text-sm text-ink-secondary">You’re about to open {selectedBooth?.name}’s page in a new tab.</p>
  <div class="mt-6 flex justify-end gap-2">
    <button type="button" onclick={() => confirmDialog.close()} class="rounded-lg border border-border-strong px-4 py-2 text-sm font-semibold text-ink-primary hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson">Cancel</button>
    <a href={selectedBooth?.url} target="_blank" rel="noopener noreferrer" onclick={() => confirmDialog.close()} class="rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-crimson">Confirm</a>
  </div>
</dialog>

{:else}
  <div class="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
    <h1 class="font-heading text-3xl font-bold text-ink-primary">ALABFest: BulSUan’s Grand Bazaar</h1>
    <p class="mt-4 text-ink-secondary">Foundation Week 2026 has ended. Thank you for exploring ALABFest with Geary!</p>
    <a href="/" class="mt-6 inline-block font-semibold text-brand-crimson hover:underline">Go to home page</a>
  </div>
{/if}

<style>
  .category-scroll { scrollbar-width: none; }
  .category-scroll::-webkit-scrollbar { display: none; }
</style>
