<script lang="ts">
  import { goto } from '$app/navigation';
  import { navigating, page } from '$app/state';
  import { untrack } from 'svelte';
  import { CAMPUS_MAP_DATA_ATTRIBUTION as mapAttribution } from '#lib/map-attribution';
  import type { CampusBuilding, MapApiResponse } from '#lib/map-types';
  import {
    parseViewBox,
    searchCampusLocations,
    type MapSearchMatch,
    type ViewBoxRect,
  } from '#lib/map-search';
  import BuildingInspector from './campus-map/BuildingInspector.svelte';
  import CampusMapSearch from './campus-map/CampusMapSearch.svelte';
  import CampusSwitcher from './campus-map/CampusSwitcher.svelte';
  import RouteLoader from './RouteLoader.svelte';
  import { createMapViewport } from './campus-map/viewport.svelte';

  import type { ResourceAction } from '#lib/resource-links';
  import type { LocationOfficeContact } from '#lib/server/directories/public-relations';

  interface Props {
    relationships: Record<string, ResourceAction[]>;
    officeContacts?: Record<string, LocationOfficeContact[]>;
    turnstileSiteKey?: string;
    map: MapApiResponse;
  }

  const { map, relationships, officeContacts = {}, turnstileSiteKey = '' }: Props = $props();

  function formatViewBox(vb: ViewBoxRect): string {
    return `${vb.x} ${vb.y} ${vb.width} ${vb.height}`;
  }

  const buildingById = $derived.by(() => {
    const lookup = new Map<string, CampusBuilding>();
    for (const b of map.buildings) {
      if (b.interactive !== false) lookup.set(b.id, b);
    }
    return lookup;
  });

  let query = $state('');
  let attributionDismissed = $state(false);
  let selectedBuildingId = $state<string | null>(null);
  let highlightedLocationId = $state<string | null>(null);
  let hoveredBuildingId = $state<string | null>(null);
  let mapContainerEl: HTMLElement | undefined = $state();

  const activeBounds = $derived(parseViewBox(map.viewBox));
  const viewport = createMapViewport(untrack(() => activeBounds));
  const roadPaths = $derived(map.paths.map(viewport.roadPath));
  const campus2RoadPaths = $derived(map.campus2Paths.map(viewport.roadPath));
  let previousCampusId = untrack(() => map.campus.id);

  $effect(() => {
    const nextBounds = activeBounds;
    const nextCampusId = map.campus.id;
    untrack(() => {
      viewport.setBounds(nextBounds);
      if (nextCampusId !== previousCampusId) {
        previousCampusId = nextCampusId;
        selectedBuildingId = null;
        highlightedLocationId = null;
        query = '';
      }
    });
  });

  $effect(() => {
    const svg = viewport.svgEl;
    if (!svg) return;
    return viewport.attachWheelAndTouch(svg);
  });

  const hasInteractiveBuildings = $derived(buildingById.size > 0);

  const selectedBuilding = $derived(
    selectedBuildingId ? (buildingById.get(selectedBuildingId) ?? null) : null,
  );

  const searchMatches = $derived(
    query.trim() ? searchCampusLocations(map.buildings.filter((building) => building.interactive !== false), query).slice(0, 12) : [],
  );

  const matchingBuildingIds = $derived.by(() => {
    const ids = new Set<string>();
    if (query.trim()) {
      for (const m of searchMatches) ids.add(m.buildingId);
    }
    return ids;
  });

  const isAtDefaultView = $derived(
    !viewport.isZoomed &&
      viewport.viewBox.x === activeBounds.x &&
      viewport.viewBox.y === activeBounds.y,
  );

  const isSwitchingCampus = $derived(
    Boolean(
      navigating.to &&
        navigating.to.url.pathname.replace(/\/+$/, '') === '/map' &&
        (navigating.to.url.searchParams.get('campus') || 'main') !== map.campus.id,
    ),
  );

  function handleSelectCampus(nextCampusId: string) {
    const href = nextCampusId === 'main' ? '/map' : `/map?${new URLSearchParams({ campus: nextCampusId })}`;
    void goto(href);
  }

  function selectBuilding(
    buildingId: string,
    options?: { locationId?: string | null; centerMap?: boolean },
  ) {
    const building = buildingById.get(buildingId);
    if (!building) return;

    selectedBuildingId = building.id;
    highlightedLocationId = options?.locationId ?? null;

    if (options?.centerMap) {
      viewport.focusBuilding(building);
    }
  }

  $effect(() => {
    const area = page.url.searchParams.get('area');
    const placement = map.labels?.find((label) => label.id === area)?.placements[0];
    if (placement) {
      untrack(() => viewport.focusBuilding({ center: placement }));
      return;
    }
    const buildingId = page.url.searchParams.get('building');
    const locationId = page.url.searchParams.get('location');
    const building = buildingId ? buildingById.get(buildingId) : undefined;
    if (!building) return;
    const validLocation = locationId && (building.locations.some((item) => item.id === locationId) || building.colleges?.some((item) => item.id === locationId));
    untrack(() => selectBuilding(building.id, { locationId: validLocation ? locationId : null, centerMap: true }));
  });

  function handleSelectMatch(match: MapSearchMatch) {
    query = match.name;
    selectBuilding(match.buildingId, {
      locationId: match.kind === 'location' ? match.id : null,
      centerMap: true,
    });
  }

  function handleQueryChange(nextQuery: string) {
    query = nextQuery;
    if (!nextQuery.trim()) {
      highlightedLocationId = null;
    }
  }

  function handleClearSearch() {
    query = '';
    highlightedLocationId = null;
  }

  function handleClearSelection() {
    selectedBuildingId = null;
    highlightedLocationId = null;
  }

  function handleBuildingClick(buildingId: string) {
    if (viewport.consumeDragClick()) return;
    selectBuilding(buildingId, { locationId: null, centerMap: false });
  }
</script>

{#snippet attributionLinks()}
  <a href={mapAttribution.sourceUrl} class="rounded-sm font-medium hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson">{mapAttribution.credit}</a>
  <a href="/terms#campus-map-data" class="rounded-sm font-medium hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson">© Geary</a>
{/snippet}

<section
  bind:this={mapContainerEl}
  aria-label={`Interactive BulSU ${map.campus.name} Map`}
  class="relative h-full w-full overflow-hidden bg-surface-subtle select-none"
>
  <svg
    bind:this={viewport.svgEl}
    viewBox={formatViewBox(viewport.viewBox)}
    role="group"
    aria-label={`Interactive 2D map of BulSU ${map.campus.name} buildings and pathways`}
    onpointerdown={viewport.handlePointerDown}
    onpointermove={viewport.handlePointerMove}
    onpointerup={viewport.handlePointerEnd}
    onpointercancel={viewport.handlePointerEnd}
    onpointerleave={viewport.handlePointerLeave}
    style="touch-action: none"
    class={`block h-full w-full select-none touch-none ${
      viewport.isDragging ? 'cursor-grabbing' : 'cursor-grab'
    }`}
  >
    <path
      d={map.perimeterPath}
      fill="var(--color-canvas-paper)"
      stroke="var(--color-border-strong)"
      stroke-width="2.5"
      style="pointer-events: none"
    />

    {#if map.waterPaths?.length}
      <g
        fill="none"
        stroke="#38bdf8"
        stroke-opacity="0.32"
        stroke-width="22"
        stroke-linecap="round"
        stroke-linejoin="round"
        style="pointer-events: none"
      >
        {#each map.waterPaths as d, index (`water-${index}`)}
          <path {d} />
        {/each}
      </g>
    {/if}

    {#each map.parks as park (`${park.name}-fill`)}
      <path
        d={park.svgPath}
        fill="var(--color-map-park-fill)"
        stroke="var(--color-map-park-stroke)"
        stroke-width="1.5"
        style="pointer-events: none"
      />
    {/each}

    <g
      fill="none"
      stroke="var(--color-border-subtle)"
      stroke-width="5"
      stroke-linecap="round"
      stroke-linejoin="round"
      style="pointer-events: none"
    >
      {#each roadPaths as d, index (index)}
        <path {d} />
      {/each}
      {#if map.showCampus2}
        {#each campus2RoadPaths as d, index (`c2-${index}`)}
          <path {d} />
        {/each}
      {/if}
    </g>

    <g
      fill="none"
      stroke="var(--color-surface-card)"
      stroke-width="2.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      style="pointer-events: none"
    >
      {#each roadPaths as d, index (index)}
        <path {d} />
      {/each}
      {#if map.showCampus2}
        {#each campus2RoadPaths as d, index (`c2-${index}`)}
          <path {d} />
        {/each}
      {/if}
    </g>

    <g aria-hidden="true" style="pointer-events: none">
      {#each map.parks as park (`${park.name}-label`)}
        <text
          x={park.center.x}
          y={park.center.y}
          text-anchor="middle"
          dominant-baseline="central"
          font-size="9"
          font-weight="600"
          fill="var(--color-map-park-ink)"
          stroke="var(--color-map-park-fill)"
          stroke-width="3"
          style="paint-order: stroke"
        >
          {park.name}
        </text>
      {/each}
    </g>

    {#each map.buildings as building (building.id)}
      {@const isSelected = selectedBuildingId === building.id}
      {@const isHovered = hoveredBuildingId === building.id}
      {@const isHighlighted = matchingBuildingIds.has(building.id)}
      {@const fill = isSelected
        ? 'var(--color-brand-crimson-solid)'
        : isHighlighted
          ? 'var(--color-brand-gold-wash)'
          : isHovered
            ? 'var(--color-brand-crimson-wash)'
            : 'var(--color-surface-card)'}
      {@const stroke = isSelected
        ? 'var(--color-brand-gold)'
        : isHighlighted
          ? 'var(--color-brand-gold)'
          : isHovered
            ? 'var(--color-brand-crimson)'
            : 'var(--color-border-strong)'}
      {@const strokeWidth = isSelected ? 3 : isHighlighted ? 2.6 : isHovered ? 2.2 : 1.6}

      {#if building.interactive === false}
        <path d={building.svgPath} fill="var(--color-surface-card)" stroke="var(--color-border-strong)" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true" />
      {:else}
      <a
        href={`#${building.id}`}
        data-building-id={building.id}
        aria-label={`${building.name} (${building.shortLabel}), ${building.locations.length} listed ${building.locations.length === 1 ? 'location' : 'locations'}`}
        aria-current={isSelected ? 'true' : undefined}
        onclick={(event) => {
          event.preventDefault();
          handleBuildingClick(building.id);
        }}
        onkeydown={(event) => {
          if (event.key === ' ') {
            event.preventDefault();
            selectBuilding(building.id, { locationId: null, centerMap: false });
          }
        }}
        onmouseenter={() => {
          hoveredBuildingId = building.id;
        }}
        onmouseleave={() => {
          hoveredBuildingId = null;
        }}
        style="touch-action: none"
        class="cursor-pointer focus-visible:outline-2 focus-visible:outline-brand-crimson"
      >
        {#if building.svgPath.includes(' M')}
          <path d={building.svgPath.split(' M')[0]} fill="transparent" />
        {/if}
        <path
          d={building.svgPath}
          class:selected-pulse={isSelected}
          {fill}
          fill-rule="evenodd"
          {stroke}
          stroke-width={strokeWidth}
          stroke-linejoin="round"
        />
      </a>
      {/if}
    {/each}

    <g aria-hidden="true" style="pointer-events: none">
      {#each map.buildings.filter((building) => building.interactive !== false) as building (`${building.id}-label`)}
        {@const isSelected = selectedBuildingId === building.id}
        {@const isHovered = hoveredBuildingId === building.id}
        {@const isHighlighted = matchingBuildingIds.has(building.id)}
        {@const textFill = isSelected ? '#FFFFFF' : 'var(--color-ink-primary)'}
        {@const textStroke = isSelected
          ? 'var(--color-brand-crimson-solid)'
          : isHighlighted
            ? 'var(--color-brand-gold-wash)'
            : isHovered
              ? 'var(--color-brand-crimson-wash)'
              : 'var(--color-surface-card)'}

        <text
          x={building.center.x}
          y={building.center.y}
          text-anchor="middle"
          dominant-baseline="central"
          font-size="10"
          font-weight="700"
          fill={textFill}
          stroke={textStroke}
          stroke-width="3"
          style="paint-order: stroke"
        >
          {building.shortLabel}
        </text>
      {/each}
    </g>

    {#each map.gates as gate (gate.id ?? gate.name)}
      {@const isEntrance = gate.kind === 'building-entrance'}
      <g
        transform={`translate(${gate.x}, ${gate.y})`}
        data-gate-name={gate.name}
        data-gate-kind={gate.kind ?? 'gate'}
        style="pointer-events: none"
      >
        <circle
          r={isEntrance ? 4 : 6}
          fill={isEntrance ? '#2563eb' : 'var(--color-brand-crimson-solid)'}
          stroke="var(--color-surface-card)"
          stroke-width="2"
        />
        {#if !isEntrance}
          <rect
            x="10"
            y="-10"
            width={gate.name.length * 5.8 + 10}
            height="19"
            rx="4"
            fill="var(--color-ink-primary)"
          />
          <text
            x="15"
            y="0"
            dominant-baseline="central"
            font-size="9.5"
            font-weight="600"
            fill="var(--color-canvas-paper)"
          >
            {gate.name}
          </text>
        {/if}
      </g>
    {/each}

    <g style="pointer-events: none">
      {#each map.labels ?? [] as label (label.id)}
        {@const highway = label.style === 'highway'}
        {@const highlighted = page.url.searchParams.get('area') === label.id}
        {#each label.placements as placement}
          {#if !placement.campus2 || map.showCampus2}
            <text
              transform={`translate(${placement.x}, ${placement.y}) rotate(${placement.rotation}) scale(${placement.scale ?? 1})`}
              text-anchor={highway ? 'start' : 'middle'}
              dominant-baseline={highway ? 'auto' : 'central'}
              font-size={highway ? 10.5 : 8}
              font-weight={highway ? 700 : 600}
              letter-spacing={highway ? '0.08em' : '0.04em'}
              fill={highlighted ? 'var(--color-brand-crimson)' : highway ? 'var(--color-ink-muted)' : 'var(--color-ink-secondary)'}
              stroke={highway ? 'none' : 'var(--color-canvas-paper)'}
              stroke-width="3"
              style="paint-order: stroke"
            >{highway ? label.name.toUpperCase() : label.name}</text>
          {/if}
        {/each}
      {/each}
    </g>
  </svg>

  {#if isSwitchingCampus}
    <div class="pointer-events-none absolute inset-0 z-[5] flex items-center justify-center bg-surface-subtle/85 backdrop-blur-[2px]">
      <RouteLoader />
    </div>
  {/if}

  <div class="pointer-events-none absolute inset-0 z-20 flex flex-col lg:right-auto lg:bottom-12 lg:w-[412px] lg:gap-2.5 lg:p-4 xl:w-[432px]">
    <div class="pointer-events-auto flex shrink-0 items-start gap-2 p-3 pb-0 lg:p-0">
      <div class="min-w-0 flex-1">
        <CampusMapSearch
          {query}
          matches={searchMatches}
          onQueryChange={handleQueryChange}
          onSelectMatch={handleSelectMatch}
          onClear={handleClearSearch}
        />
      </div>
      {#if map.campuses.length > 1}
        <CampusSwitcher
          campuses={map.campuses}
          value={map.campus.id}
          onSelect={handleSelectCampus}
        />
      {/if}
    </div>

    <BuildingInspector
      campus={map.campus}
      {hasInteractiveBuildings}
      {relationships}
      {officeContacts}
      {turnstileSiteKey}
      {attributionLinks}
      {attributionDismissed}
      onDismissAttribution={() => (attributionDismissed = true)}
      {selectedBuilding}
      {highlightedLocationId}
      onClearSelection={handleClearSelection}
      onClearLocationHighlight={() => (highlightedLocationId = null)}
      containerEl={mapContainerEl}
    />
  </div>

  <div
    class={`pointer-events-none absolute right-3 z-10 flex flex-col items-center gap-2 max-lg:motion-safe:transition-[bottom] max-lg:motion-safe:duration-200 max-lg:motion-safe:ease-out lg:right-4 lg:bottom-16 ${
      attributionDismissed ? 'bottom-29' : 'bottom-41'
    }`}
  >
    <div
      role="img"
      aria-label="Compass pointing North"
      title="North"
      class="flex h-10 w-10 items-center justify-center rounded-full border border-border-subtle bg-surface-card/95 shadow-md"
    >
      <svg viewBox="-20 -20 40 40" class="h-8 w-8" aria-hidden="true">
        <polygon points="0,-13 4.5,3 0,-0.5 -4.5,3" fill="var(--color-brand-crimson)" />
        <text
          x="0"
          y="12"
          text-anchor="middle"
          font-size="8.5"
          font-weight="700"
          fill="var(--color-ink-primary)"
        >
          N
        </text>
      </svg>
    </div>

    <div
      class="pointer-events-auto flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface-card/95 shadow-md divide-y divide-border-subtle"
      role="group"
      aria-label="Map zoom controls"
    >
    <button
      type="button"
      aria-label="Zoom in map"
      onclick={viewport.zoomIn}
      class="inline-flex h-10 w-10 items-center justify-center text-base font-bold text-ink-primary transition-colors motion-safe:active:scale-90 hover:bg-surface-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-crimson"
    >
      +
    </button>
    <button
      type="button"
      aria-label="Zoom out map"
      onclick={viewport.zoomOut}
      class="inline-flex h-10 w-10 items-center justify-center text-base font-bold text-ink-primary transition-colors motion-safe:active:scale-90 hover:bg-surface-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-crimson"
    >
      -
    </button>
    <button
      type="button"
      aria-label="Reset map view"
      disabled={isAtDefaultView}
      onclick={viewport.resetView}
      title="Reset map view"
      class="inline-flex h-10 w-10 items-center justify-center text-ink-primary transition-colors motion-safe:active:scale-90 hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-crimson"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        class="h-4 w-4"
        aria-hidden="true"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5"
        />
      </svg>
    </button>
    </div>
  </div>

  <div
    aria-label="Map legend"
    class="pointer-events-auto absolute right-4 bottom-4 z-10 hidden h-9 items-center gap-3.5 rounded-full border border-border-subtle bg-surface-card/95 px-4 text-xs text-ink-secondary shadow-md backdrop-blur-xs lg:flex"
  >
    <span class="inline-flex items-center gap-1.5">
      <span class="h-2.5 w-2.5 rounded-xs border border-brand-gold bg-brand-crimson-solid"></span>
      Selected
    </span>
    <span class="inline-flex items-center gap-1.5">
      <span class="h-2.5 w-2.5 rounded-xs border border-brand-gold bg-brand-gold-wash"></span>
      Search match
    </span>
    <span class="inline-flex items-center gap-1.5">
      <span class="h-2.5 w-2.5 rounded-xs border border-border-strong bg-surface-card"></span>
      Building
    </span>
    <span class="inline-flex items-center gap-1.5">
      <span class="h-2.5 w-2.5 rounded-xs border border-[var(--color-map-park-stroke)] bg-[var(--color-map-park-fill)]"></span>
      Park
    </span>
    <span class="inline-flex items-center gap-1.5">
      <span class="h-2.5 w-2.5 rounded-full bg-brand-crimson-solid"></span>
      Campus Gate
    </span>
    <span class="inline-flex items-center gap-1.5">
      <span class="h-2 w-2 rounded-full bg-blue-600"></span>
      Building Entrance
    </span>
  </div>

  <div role="group" aria-label="Map attribution" class="absolute bottom-4 left-4 z-30 hidden h-9 items-center gap-2 rounded-full border border-border-subtle bg-surface-card px-4 text-xs text-ink-primary shadow-md lg:flex">
    {@render attributionLinks()}
  </div>
</section>

<style>
  @media (prefers-reduced-motion: no-preference) {
    .selected-pulse { animation: building-highlight 420ms ease-out; }
  }
  @keyframes building-highlight {
    50% { filter: brightness(1.5); }
  }
</style>
