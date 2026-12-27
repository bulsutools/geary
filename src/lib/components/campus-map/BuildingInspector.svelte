<script lang="ts">
  import { page } from '$app/state';
  import ContributionDialog from '#lib/components/ContributionDialog.svelte';
  import EntryDetailsDialog from '#lib/components/EntryDetailsDialog.svelte';
  import DirectoryLinkIcons from '#lib/components/directories/DirectoryLinkIcons.svelte';
  import PencilIcon from '#lib/components/PencilIcon.svelte';
  import type { DirectoryLink } from '#lib/directory-schema';
  import { contactLinks, mapLocationLinks } from '#lib/map-location-links';
  import DirectoryRelatedRecords from '#lib/components/DirectoryRelatedRecords.svelte';
  import type { ResourceAction } from '#lib/resource-links';
  import type { LocationOfficeContact } from '#lib/server/directories/public-relations';
  import GuideResourceCard from '#lib/components/GuideResourceCard.svelte';
  import { animateValue, type AnimationControl } from '#lib/animate';
  import type { Snippet } from 'svelte';
  import { fade, fly } from 'svelte/transition';
  import type { CampusBuilding, CampusSummary } from '#lib/map-types';
  import {
    getCollegeShortLabel,
    getLocationType,
    groupLocationsByFloor,
    partitionBuildingLocations,
  } from '#lib/map-search';

  type SheetSnap = 'collapsed' | 'half' | 'expanded';

  const COLLAPSED_HEIGHT_PX = 104;
  const ATTRIBUTION_HEIGHT_PX = 40;
  const HALF_HEIGHT_RATIO = 0.48;
  const EXPANDED_HEIGHT_RATIO = 0.82;
  const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

  interface Props {
    campus: CampusSummary;
    hasInteractiveBuildings?: boolean;
    relationships: Record<string, ResourceAction[]>;
    officeContacts?: Record<string, LocationOfficeContact[]>;
    turnstileSiteKey?: string;
    locationDocuments: Record<string, { slug: string; name: string }[]>;
    attributionLinks: Snippet;
    attributionDismissed: boolean;
    onDismissAttribution: () => void;
    selectedBuilding: CampusBuilding | null;
    highlightedLocationId: string | null;
    onClearSelection: () => void;
    onClearLocationHighlight?: () => void;
    containerEl: HTMLElement | undefined;
  }

  const {
    campus,
    hasInteractiveBuildings = true,
    locationDocuments,
    relationships,
    officeContacts = {},
    turnstileSiteKey = '',
    attributionLinks,
    attributionDismissed,
    onDismissAttribution,
    selectedBuilding,
    highlightedLocationId,
    onClearSelection,
    onClearLocationHighlight,
    containerEl,
  }: Props = $props();

  let collegeOpen = $state(false);
  let collegeName = $state('');
  let collegeTrigger = $state<HTMLButtonElement>();
  let detailsOpen = $state(false);
  let details = $state<{ title: string; description: string; notes?: string; links: DirectoryLink[]; buildingId: string; locationId: string; directoryRecordId: string; documents?: { slug: string; name: string }[] }>();
  let detailsTrigger: HTMLButtonElement | undefined = $state();
  let contributionOpen = $state(false);
  let contributionContext = $state<{ slug: string; title: string; entityId: string }>();
  let contributionTrigger: HTMLElement | undefined = $state();
  function openDetails(event: MouseEvent, entry: NonNullable<typeof details>) {
    detailsTrigger = event.currentTarget as HTMLButtonElement;
    details = entry;
    detailsOpen = true;
  }
  function openContribution(context: { slug: string; title: string; entityId: string }, trigger?: HTMLElement) {
    contributionContext = context;
    contributionTrigger = trigger;
    detailsOpen = false;
    contributionOpen = true;
  }

  let sheetHandle: HTMLButtonElement | undefined = $state();
  let selectedFloor = $state<string>('all');
  let isDesktop = $state(false);
  let sheetSnap = $state<SheetSnap>('collapsed');
  let dragHeightPx = $state<number | null>(null);
  let sheetAnimation: AnimationControl | undefined;
  let reducedMotion = $state(true);
  $effect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { reducedMotion = media.matches; };
    update();
    media.addEventListener('change', update);
    return () => { media.removeEventListener('change', update); sheetAnimation?.stop(); };
  });
  let locationListEl: HTMLUListElement | undefined = $state();
  let lastScrolledHighlight: string | null = null;

  let sheetDrag: {
    pointerId: number;
    startY: number;
    startHeight: number;
    moved: boolean;
  } | null = null;

  const partitionedLocations = $derived(
    selectedBuilding
      ? partitionBuildingLocations(selectedBuilding.locations)
      : { colleges: [], others: [] },
  );

  const groupedOthers = $derived(groupLocationsByFloor(partitionedLocations.others));

  const filteredLocations = $derived(
    selectedFloor === 'all'
      ? partitionedLocations.others
      : (groupedOthers.floorGroups.find((g) => g.floor === selectedFloor)?.locations ?? []),
  );

  const isMobileCollapsed = $derived(!isDesktop && sheetSnap === 'collapsed' && dragHeightPx === null);
  const locationCount = $derived(selectedBuilding?.locations.length ?? 0);

  const mobileSheetHeight = $derived(
    dragHeightPx !== null
      ? `${dragHeightPx}px`
      : sheetSnap === 'collapsed'
        ? `${COLLAPSED_HEIGHT_PX}px`
        : `${(sheetSnap === 'half' ? HALF_HEIGHT_RATIO : EXPANDED_HEIGHT_RATIO) * 100}%`,
  );

  $effect(() => {
    const mq = window.matchMedia(DESKTOP_MEDIA_QUERY);
    isDesktop = mq.matches;
    const onChange = (event: MediaQueryListEvent) => {
      isDesktop = event.matches;
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  });

  $effect(() => {
    const _buildingId = selectedBuilding?.id;
    const _highlightId = highlightedLocationId;
    void _highlightId;
    selectedFloor = 'all';
    sheetSnap = _buildingId ? 'half' : 'collapsed';
    dragHeightPx = null;
  });

  $effect(() => {
    const _floor = selectedFloor;
    const _snap = sheetSnap;
    const _bId = selectedBuilding?.id;
    void _floor;
    void _snap;
    void _bId;

    if (!highlightedLocationId) {
      lastScrolledHighlight = null;
      return;
    }
    if (lastScrolledHighlight === highlightedLocationId) return;
    const listEl = locationListEl;
    if (!listEl) return;
    const matchEl = listEl.querySelector<HTMLElement>('[data-search-match="true"]');
    if (!matchEl) return;

    lastScrolledHighlight = highlightedLocationId;
    const rafId = requestAnimationFrame(() => {
      matchEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(rafId);
  });

  function getContainerHeight(): number {
    return containerEl?.clientHeight ?? 600;
  }

  function getSnapHeightPx(snap: SheetSnap, containerHeight: number): number {
    if (snap === 'collapsed') return COLLAPSED_HEIGHT_PX;
    if (snap === 'half') return Math.round(containerHeight * HALF_HEIGHT_RATIO);
    return Math.round(containerHeight * EXPANDED_HEIGHT_RATIO);
  }

  function handleSheetPointerDown(event: PointerEvent) {
    if (isDesktop) return;
    sheetAnimation?.stop();
    if ((event.target as HTMLElement).closest('[data-no-drag="true"]')) return;

    const containerHeight = getContainerHeight();
    const startHeight = dragHeightPx ?? getSnapHeightPx(sheetSnap, containerHeight);
    sheetDrag = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startHeight,
      moved: false,
    };
    try {
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic events
    }
  }

  function handleSheetPointerMove(event: PointerEvent) {
    if (!sheetDrag || sheetDrag.pointerId !== event.pointerId) return;

    const dy = sheetDrag.startY - event.clientY;
    if (!sheetDrag.moved && Math.abs(dy) < 5) return;
    sheetDrag.moved = true;

    const containerHeight = getContainerHeight();
    const maxHeight = Math.round(containerHeight * 0.86);
    dragHeightPx = Math.min(maxHeight, Math.max(COLLAPSED_HEIGHT_PX, sheetDrag.startHeight + dy));
  }

  function handleSheetPointerEnd(event: PointerEvent) {
    if (!sheetDrag || sheetDrag.pointerId !== event.pointerId) return;

    try {
      const target = event.currentTarget as HTMLElement;
      if (target.hasPointerCapture(event.pointerId)) {
        target.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore synthetic events
    }

    if (sheetDrag.moved && dragHeightPx !== null) {
      const containerHeight = getContainerHeight();
      const collapsedPx = getSnapHeightPx('collapsed', containerHeight);
      const halfPx = getSnapHeightPx('half', containerHeight);
      const expandedPx = getSnapHeightPx('expanded', containerHeight);
      const dy = sheetDrag.startY - event.clientY;

      if (dy > 40) {
        sheetSnap = dragHeightPx > halfPx + 24 ? 'expanded' : 'half';
      } else if (dy < -40) {
        sheetSnap = dragHeightPx < halfPx - 24 ? 'collapsed' : 'half';
      } else {
        const distances: Array<[SheetSnap, number]> = [
          ['collapsed', Math.abs(dragHeightPx - collapsedPx)],
          ['half', Math.abs(dragHeightPx - halfPx)],
          ['expanded', Math.abs(dragHeightPx - expandedPx)],
        ];
        distances.sort((a, b) => a[1] - b[1]);
        sheetSnap = distances[0]?.[0] ?? 'collapsed';
      }
    }

    sheetDrag = null;
    if (dragHeightPx !== null && !reducedMotion) {
      const target = getSnapHeightPx(sheetSnap, getContainerHeight());
      sheetAnimation = animateValue(dragHeightPx, target, {
        duration: 0.3,
        onUpdate: (height) => { dragHeightPx = height; },
        onComplete: () => { dragHeightPx = null; },
      });
    } else dragHeightPx = null;
  }

  function cycleSheetSnap() {
    if (sheetSnap === 'collapsed') sheetSnap = 'half';
    else if (sheetSnap === 'half') sheetSnap = 'expanded';
    else sheetSnap = 'collapsed';
  }
</script>

{#if !attributionDismissed}
  <div
    role="group"
    aria-label="Map attribution"
    class="pointer-events-auto absolute inset-x-3 z-10 flex items-center justify-between gap-1 rounded-xl border border-border-subtle bg-surface-card px-2 text-xs text-ink-primary shadow-md lg:hidden"
    style:bottom={`calc(${COLLAPSED_HEIGHT_PX}px + 0.5rem)`}
    style:height={`${ATTRIBUTION_HEIGHT_PX}px`}
    out:fly={{ y: 4, duration: reducedMotion ? 0 : 200 }}
  >
    <div class="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-2">
      {@render attributionLinks()}
    </div>
    <button
      type="button"
      aria-label="Hide map attribution"
      class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-secondary hover:bg-border-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson"
      onclick={() => {
        onDismissAttribution();
        sheetHandle?.focus();
      }}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4" aria-hidden="true">
        <path stroke-linecap="round" d="m6 6 12 12M18 6 6 18" />
      </svg>
    </button>
  </div>
{/if}

<aside
  aria-live="polite"
  aria-label="Selected building locations"
  style:height={isDesktop ? undefined : mobileSheetHeight}
  class={`pointer-events-auto absolute inset-x-0 bottom-0 z-20 flex flex-col overflow-hidden rounded-t-2xl border-t border-border-subtle bg-surface-card shadow-[0_-8px_24px_rgba(0,0,0,0.12)] lg:static lg:inset-auto lg:h-auto! lg:min-h-0 lg:max-h-full lg:rounded-2xl lg:border lg:shadow-md ${
    dragHeightPx === null ? 'motion-safe:transition-[height] motion-safe:duration-200 motion-safe:ease-out' : 'transition-none'
  }`}
>
  <div
    role="presentation"
    onpointerdown={handleSheetPointerDown}
    onpointermove={handleSheetPointerMove}
    onpointerup={handleSheetPointerEnd}
    onpointercancel={handleSheetPointerEnd}
    class="shrink-0 touch-none px-4 pt-2.5 pb-3 lg:touch-auto lg:px-4 lg:pt-3.5 lg:pb-3"
  >
    <button
      type="button"
      bind:this={sheetHandle}
      onclick={cycleSheetSnap}
      aria-label={sheetSnap === 'expanded'
        ? 'Collapse building locations sheet'
        : 'Expand building locations sheet'}
      class="mx-auto mb-2.5 flex h-4 w-16 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-brand-crimson lg:hidden"
    >
      <span class="h-1.5 w-10 rounded-full bg-border-strong" aria-hidden="true"></span>
    </button>

    {#if selectedBuilding}
      {#key selectedBuilding.id}
      <div in:fade={{ duration: reducedMotion ? 0 : 180 }}>
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <h2 class="truncate font-heading text-lg font-bold leading-snug text-ink-primary lg:text-xl">
              {selectedBuilding.name}
            </h2>
            <p class="mt-0.5 text-xs text-ink-secondary">
              {locationCount} {locationCount === 1 ? 'location' : 'locations'}
            </p>
            {#if selectedBuilding.summary && selectedBuilding.summary.trim() !== selectedBuilding.name.trim()}
              <p class={'mt-1 text-xs leading-relaxed text-ink-secondary ' + (isMobileCollapsed ? 'hidden lg:block' : 'block')}>
                {selectedBuilding.summary}
              </p>
            {/if}
          </div>
          <button
            type="button"
            data-no-drag="true"
            onclick={onClearSelection}
            aria-label="Close building details"
            class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-ink-secondary transition-colors hover:bg-border-subtle hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              class="h-4 w-4"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {#if selectedBuilding.colleges && selectedBuilding.colleges.length > 0}
          <ul
            aria-label="Colleges in this building"
            class={`mt-2.5 flex-wrap gap-1.5 ${isMobileCollapsed ? 'hidden lg:flex' : 'flex'}`}
          >
            {#each selectedBuilding.colleges as college (college.id)}
              {@const isHighlightedCollege = highlightedLocationId === college.id}
              <li>
                <button
                  type="button"
                  data-no-drag="true"
                  aria-haspopup="dialog"
                  aria-label={college.name}
                  data-search-match={isHighlightedCollege ? 'true' : undefined}
                  onclick={(event) => {
                    collegeName = college.name;
                    collegeTrigger = event.currentTarget;
                    collegeOpen = true;
                  }}
                  class={`cursor-pointer rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide transition-colors hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson ${
                    isHighlightedCollege
                      ? 'border-brand-crimson bg-brand-crimson text-white'
                      : 'border-brand-crimson/20 bg-brand-crimson-wash text-brand-crimson'
                  }`}
                >
                  {getCollegeShortLabel(college)}
                </button>
              </li>
            {/each}
          </ul>
        {/if}
        <div class="mt-2.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-no-drag="true"
            onclick={(event) => openContribution({ slug: selectedBuilding.id, title: selectedBuilding.name, entityId: 'building:' + selectedBuilding.id }, event.currentTarget)}
            class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-surface-card px-2.5 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-brand-crimson hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5 shrink-0"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /><path d="M12 7v6M9 10h6" /></svg>
            Suggest an edit
          </button>
          {#if page.data.adminUser}
            <a
              data-no-drag="true"
              href={'/admin/map?building=' + encodeURIComponent(selectedBuilding.id)}
              class="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-surface-card px-2.5 py-1.5 text-xs font-semibold text-brand-crimson transition-colors hover:bg-brand-crimson-wash focus-visible:outline-2 focus-visible:outline-brand-crimson"
            >
              <PencilIcon />
              Edit Building
            </a>
          {/if}
        </div>
      </div>
      {/key}
    {:else}
      <div>
        <div class="flex items-center justify-between gap-2">
          <p class="font-heading text-sm font-bold text-ink-primary lg:text-base">
            {campus.name}
          </p>
          {#if !hasInteractiveBuildings}
            <button
              type="button"
              data-no-drag="true"
              onclick={(event) =>
                openContribution(
                  { slug: 'map', title: campus.name, entityId: 'campus:' + campus.id },
                  event.currentTarget,
                )}
              class="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-brand-crimson transition-colors hover:bg-brand-crimson-wash focus-visible:outline-2 focus-visible:outline-brand-crimson"
            >
              <PencilIcon /> Suggest an edit
            </button>
          {/if}
        </div>
        <p class="mt-0.5 text-xs text-ink-secondary">
          {#if hasInteractiveBuildings}
            Select any building on the map to see the locations inside.
          {:else}
            Building names and indoor locations haven't been verified yet.
          {/if}
        </p>
      </div>
    {/if}
  </div>

  <div class={`min-h-0 flex-1 overflow-y-auto overscroll-contain lg:[scrollbar-gutter:stable] ${selectedBuilding ? 'lg:border-t lg:border-border-subtle' : 'lg:hidden'}`}>
    {#if selectedBuilding}
      {@const building = selectedBuilding}
      <div class={`border-t border-border-subtle px-4 py-3 lg:border-t-0 ${isMobileCollapsed ? 'hidden lg:block' : 'block'}`}>
        {#if partitionedLocations.others.length > 0}
          {#if groupedOthers.floorGroups.length > 1}
            <div role="group" aria-label="Filter locations by floor" class="mb-3 flex flex-wrap gap-1.5">
              <button
                type="button"
                onclick={() => {
                  selectedFloor = 'all';
                }}
                aria-pressed={selectedFloor === 'all'}
                class={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-crimson ${
                  selectedFloor === 'all'
                    ? 'border-brand-crimson bg-brand-crimson text-white'
                    : 'border-border-subtle bg-canvas-paper text-ink-secondary hover:border-border-strong hover:text-ink-primary'
                }`}
              >
                All
              </button>
              {#each groupedOthers.floorGroups as group (group.floor)}
                <button
                  type="button"
                  onclick={() => {
                    selectedFloor = group.floor;
                  }}
                  aria-pressed={selectedFloor === group.floor}
                  class={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-crimson ${
                    selectedFloor === group.floor
                      ? 'border-brand-crimson bg-brand-crimson text-white'
                      : 'border-border-subtle bg-canvas-paper text-ink-secondary hover:border-border-strong hover:text-ink-primary'
                  }`}
                >
                  {group.floor}
                </button>
              {/each}
            </div>
          {/if}

          <ul bind:this={locationListEl} class="space-y-2 pb-2">
            {#each filteredLocations as loc (loc.id)}
              {@const building = selectedBuilding}
              {@const isHighlightedLoc = highlightedLocationId === loc.id}
              {@const floorLabel = loc.floor?.trim()}
              <li
                data-search-match={isHighlightedLoc ? 'true' : undefined}
                class={`rounded-lg border transition-colors ${
                  isHighlightedLoc
                    ? 'border-brand-crimson bg-brand-crimson-wash/50 ring-1 ring-brand-crimson'
                    : 'border-border-subtle bg-canvas-paper'
                }`}
              >
                <button type="button" aria-haspopup="dialog"
                  onclick={(event) => openDetails(event, {
                    title: loc.name,
                    description: [building.name, getLocationType(loc), floorLabel].filter(Boolean).join(' · '),
                    notes: loc.notes,
                    links: [...contactLinks(loc.phone, loc.emails), ...mapLocationLinks(loc.links)],
                    buildingId: building.id,
                    locationId: loc.id,
                    directoryRecordId: building.id + '::' + loc.id,
                    documents: locationDocuments[`${building.id}/${loc.id}`] ?? [],
                  })}
                  class="flex w-full items-center justify-between gap-3 rounded-lg p-3 text-left hover:bg-surface-subtle/60 focus-visible:outline-2 focus-visible:outline-brand-crimson"
                >
                  <span>
                    <span class="block text-sm font-semibold text-ink-primary">{loc.name}</span>
                    <span class="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-medium text-ink-secondary">
                      <span class="inline-flex items-center gap-1">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-3.5 shrink-0" aria-hidden="true"><path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" /><circle cx="7.5" cy="7.5" r=".5" fill="currentColor" /></svg>
                        {getLocationType(loc)}
                      </span>
                      {#if floorLabel}
                        <span class="inline-flex items-center gap-1">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-3.5 shrink-0" aria-hidden="true"><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" /><path d="m22 12.18-9.17 4.16a2 2 0 0 1-1.66 0L2 12.18" /><path d="m22 17.18-9.17 4.16a2 2 0 0 1-1.66 0L2 17.18" /></svg>
                          {floorLabel}
                        </span>
                      {/if}
                    </span>
                  </span>
                  <span aria-hidden="true" class="text-ink-secondary">›</span>
                </button>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="text-sm text-ink-secondary">
            No listed locations for this building yet.
          </p>
        {/if}
      </div>
    {/if}
  </div>
</aside>

{#if selectedBuilding && collegeName}
  <EntryDetailsDialog bind:open={collegeOpen} title={collegeName} description={selectedBuilding.name} origin="map" returnFocus={collegeTrigger} />
{/if}

{#if details}
  {@const activeDetails = details}
  {@const contacts = officeContacts['location:' + activeDetails.directoryRecordId] ?? []}
  {@const registrarModal = activeDetails.buildingId === 'flores-hall' && activeDetails.locationId === 'registrar'}
  {@const issuedDocuments = registrarModal ? [] : (activeDetails.documents ?? [])}
  {@const issuedHrefs = new Set(issuedDocuments.map((document) => '/documents/' + encodeURIComponent(document.slug)))}
  {@const locationRelated = (relationships['location:' + activeDetails.directoryRecordId] ?? []).filter((action) => !issuedHrefs.has(action.href))}
  <EntryDetailsDialog bind:open={detailsOpen} title={activeDetails.title} description={activeDetails.description} origin="map" returnFocus={detailsTrigger}>
    <div class="mt-3 flex flex-wrap items-center gap-3">
      <button
        type="button"
        onclick={() => openContribution({ slug: activeDetails.directoryRecordId, title: activeDetails.title, entityId: 'location:' + activeDetails.directoryRecordId }, detailsTrigger)}
        class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-surface-card px-3 py-2 text-sm font-semibold text-ink-primary transition-colors hover:border-brand-crimson hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5 shrink-0"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /><path d="M12 7v6M9 10h6" /></svg>
        Suggest an edit
      </button>
      {#if page.data.adminUser}
        <a
          class="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-surface-card px-3 py-2 text-sm font-semibold text-brand-crimson transition-colors hover:bg-brand-crimson-wash focus-visible:outline-2 focus-visible:outline-brand-crimson"
          href={'/admin/map?building=' + encodeURIComponent(activeDetails.buildingId) + '&location=' + encodeURIComponent(activeDetails.locationId)}
        >
          <PencilIcon />
          Edit Location
        </a>
      {/if}
    </div>
    {#if activeDetails.links.length}
      <section class="mt-4 space-y-2" aria-label="Links">
        <h3 class="text-sm font-semibold">Links</h3>
        <DirectoryLinkIcons links={activeDetails.links} />
      </section>
    {/if}
    {#if activeDetails.notes}<p class="mt-3 text-sm text-ink-secondary">{activeDetails.notes}</p>{/if}
    {#if contacts.length > 0}
      <section class="mt-4 space-y-2 border-t border-border-subtle pt-3 text-sm" aria-label="Contact">
        <h3 class="text-xs font-semibold uppercase tracking-wide text-ink-secondary">Contact</h3>
        {#each contacts as contact (contact.officeId)}
          <div class="space-y-0.5">
            <a href={'/directories/satellite-campus-offices?record=' + encodeURIComponent(contact.officeId)} class="font-medium text-brand-crimson hover:underline">
              {contact.officeName}
            </a>
            {#if contact.phone}<p class="text-ink-secondary">{contact.phone}</p>{/if}
            {#each contact.emails as email (email)}
              <p><a href={'mailto:' + email} class="text-ink-secondary hover:text-brand-crimson hover:underline">{email}</a></p>
            {/each}
          </div>
        {/each}
      </section>
    {/if}
    <DirectoryRelatedRecords actions={locationRelated} variant="map" />
    {#if issuedDocuments.length}
      <section class="mt-4 space-y-2" aria-label="Documents issued here">
        <h3 class="text-sm font-semibold">Documents issued here</h3>
        {#each issuedDocuments as document (document.slug)}
          <GuideResourceCard action={{ href: '/documents/' + encodeURIComponent(document.slug), label: document.name, destination: 'document' }} />
        {/each}
      </section>
    {/if}
  </EntryDetailsDialog>
{/if}

{#if contributionContext}
  {#key contributionContext.entityId}
    <ContributionDialog
      bind:open={contributionOpen}
      context={{ type: 'map', slug: contributionContext.slug, title: contributionContext.title, entityId: contributionContext.entityId }}
      siteKey={turnstileSiteKey}
      returnFocus={contributionTrigger}
    />
  {/key}
{/if}
