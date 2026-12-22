<script module lang="ts">
  import type { UnifiedSearchItem } from '#lib/search';

  let cachedIndex: UnifiedSearchItem[] | null = null;
  let pendingFetch: Promise<UnifiedSearchItem[]> | null = null;

  async function loadSearchIndex(): Promise<UnifiedSearchItem[]> {
    if (cachedIndex) {
      return cachedIndex;
    }
    if (!pendingFetch) {
      pendingFetch = fetch('/search-index.json')
        .then(async (response) => {
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          const data = (await response.json()) as UnifiedSearchItem[];
          cachedIndex = data;
          return data;
        })
        .finally(() => {
          pendingFetch = null;
        });
    }
    return pendingFetch;
  }
</script>

<script lang="ts">
  import { goto } from '$app/navigation';
  import { tick } from 'svelte';
  import { Combobox } from 'bits-ui';
  import { fade } from 'svelte/transition';
  import { page } from '$app/state';
  import { CATEGORIES, type CategoryMeta } from '../../data/categories';
  import { filterAndRankSearchItems } from '#lib/search';
  import { bindSearchShortcut } from '#lib/search-shortcut';

  const dynamicCategories = $derived(
    (page.data as { categories?: CategoryMeta[] } | undefined)?.categories ?? CATEGORIES,
  );

  interface Props {
    variant?: 'hero' | 'header';
    enableGlobalShortcut?: boolean;
  }

  const { variant = 'hero', enableGlobalShortcut = false }: Props = $props();

  const HERO_PLACEHOLDERS = [
    'Search guides, documents, directories, events, locations...',
    'Request TOR, Good Moral, or COG',
    'Find a building, office, or room',
    'When are midterms or holidays?',
    'Student organizations & publications',
    'Satellite campus office contacts',
    'BulSU programs & min GWA',
    'How to shift, transfer, or drop',
  ] as const;

  const uid = $props.id();
  const inputId = `${uid}-input`;
  const panelId = `${uid}-panel`;

  let query = $state('');
  let items = $state<UnifiedSearchItem[]>(cachedIndex ?? []);
  let isLoading = $state(false);
  let fetchError = $state(false);
  let isOpen = $state(false);
  let activeIndex = $state(-1);
  let keyboardMoved = $state(false);
  let isHydrated = $state(false);
  let isFocused = $state(false);
  let placeholderIndex = $state(0);
  let placeholderVisible = $state(true);

  let inputEl = $state<HTMLInputElement | null>(null);
  let panelEl: HTMLDivElement | undefined = $state();
  let reducedMotion = $state(true);

  $effect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { reducedMotion = media.matches; };
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  });

  const isHero = $derived(variant === 'hero');
  const trimmedQuery = $derived(query.trim());
  const sitePages = [
    { title: 'Student Guides', href: '/guides', preview: 'Browse student guides and handbooks.', keywords: 'student guides articles' },
    { title: 'Documents', href: '/documents', preview: 'Requirements, fees, and steps for university documents.', keywords: 'documents forms' },
    { title: 'Directories', href: '/directories', preview: 'Find recognized student organizations and campus directories.', keywords: 'directories student organizations' },
    { title: 'Campus Map', href: '/map', preview: 'Find buildings and locations on campus.', keywords: 'campus map buildings locations' },
    { title: 'Academic Calendar', href: '/calendar', preview: 'View academic dates and events.', keywords: 'academic calendar dates events' },
    { title: 'About Geary', href: '/about', preview: 'Learn about Geary.', keywords: 'about geary transparency' },
    { title: 'Contribute', href: '/contribute', preview: 'Help improve Geary.', keywords: 'contribute contribute to geary' },
    { title: 'Terms of Service', href: '/terms', preview: 'Read the terms of service.', keywords: 'terms of service tos terms' },
    { title: 'Privacy Policy', href: '/privacy', preview: 'Learn about privacy on Geary.', keywords: 'privacy policy data' },
  ];
  const results = $derived.by(() => {
    if (!trimmedQuery) return [];
    const tokens = trimmedQuery.toLowerCase().split(/\s+/);
    const pages = sitePages.filter((item) => tokens.every((token) => item.keywords.includes(token)))
      .map((item) => ({ ...item, key: `page:${item.href}`, typeLabel: 'Page' }));
    const indexed = filterAndRankSearchItems(items, trimmedQuery).map((item) => ({
      title: item.title,
      preview: item.preview,
      href: item.href,
      key: `${item.kind}:${item.slug}`,
      typeLabel: item.typeLabel,
    }));
    return [...pages, ...indexed].slice(0, 8);
  });
  const showPanel = $derived(isOpen && (trimmedQuery.length > 0 || fetchError));
  // Close dropdown on SPA route change
  $effect(() => {
    const _path = page.url.pathname;
    void _path;
    isOpen = false;
    activeIndex = -1;
  });

  // Keep the focused input visible as the mobile keyboard changes the viewport.
  $effect(() => {
    if (!isFocused || !window.matchMedia('(max-width: 767px)').matches) return;
    const viewport = window.visualViewport;
    const revealInput = () => {
      if (!inputEl || document.activeElement !== inputEl) return;
      const rect = inputEl.getBoundingClientRect();
      const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
      if (rect.bottom > bottom - 24) {
        inputEl.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    };
    const frame = requestAnimationFrame(revealInput);
    viewport?.addEventListener('resize', revealInput);
    viewport?.addEventListener('scroll', revealInput);
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener('resize', revealInput);
      viewport?.removeEventListener('scroll', revealInput);
    };
  });

  // Mark hydrated
  $effect(() => {
    isHydrated = true;
  });

  // Cycling placeholder in hero mode
  $effect(() => {
    if (!isHero || isFocused || query.length > 0) {
      placeholderVisible = true;
      return;
    }

    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    let swapTimer: number | undefined;
    const interval = window.setInterval(() => {
      placeholderVisible = false;
      swapTimer = window.setTimeout(() => {
        placeholderIndex = (placeholderIndex + 1) % HERO_PLACEHOLDERS.length;
        placeholderVisible = true;
      }, 300);
    }, 3500);

    return () => {
      window.clearInterval(interval);
      if (swapTimer !== undefined) {
        window.clearTimeout(swapTimer);
      }
    };
  });

  // Global `/` and `Ctrl/Cmd+K` shortcut
  $effect(() => {
    if (!enableGlobalShortcut) return;

    return bindSearchShortcut(() => {
      inputEl?.focus();
      isOpen = true;
      void ensureIndexLoaded();
    });
  });

  async function ensureIndexLoaded(forceRetry = false) {
    if (cachedIndex) {
      items = cachedIndex;
      fetchError = false;
      return;
    }

    if (fetchError && !forceRetry) {
      return;
    }

    isLoading = true;
    fetchError = false;
    try {
      const data = await loadSearchIndex();
      items = data;
    } catch {
      fetchError = true;
    } finally {
      isLoading = false;
    }
  }

  function handleInputKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      isOpen = false;
      inputEl?.blur();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      // Bits highlights the first match as the query changes. Keep the first
      // Down press on that match, as in the original search interaction.
      if (!keyboardMoved && event.key === 'ArrowDown' && activeIndex === 0) event.preventDefault();
      keyboardMoved = true;
    } else if (event.key === 'Enter' && isHero && trimmedQuery && !keyboardMoved && !event.isComposing && (results.length === 0 || trimmedQuery.toLowerCase() === 'do a barrel roll')) {
      event.preventDefault();
      isOpen = false;
      if (trimmedQuery.toLowerCase() === 'do a barrel roll') sessionStorage.setItem('geary-barrel-roll', '1');
      else sessionStorage.removeItem('geary-barrel-roll');
      void goto(`/guides?${new URLSearchParams({ q: trimmedQuery })}`);
    }
  }

  async function selectResult(value: string) {
    const result = results.find((item) => item.key === value);
    if (!result) return;
    isOpen = false;
    void goto(result.href);
    await tick();
    if (inputEl) inputEl.value = query;
  }
</script>

<Combobox.Root type="single" bind:open={() => showPanel, (next) => isOpen = next} inputValue={query} bind:value={() => '', selectResult} loop>
<div
  class={isHero ? 'relative w-full max-w-2xl mx-auto' : 'relative w-full'}
>
  <label for={inputId} class="sr-only">Search Geary</label>

  <div class={isHero ? 'hero-search-beam shadow-xs' : undefined}>
    <div class="relative flex items-center">
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        class={`pointer-events-none absolute text-ink-muted ${
          isHero ? 'left-4 h-5 w-5' : 'left-3 h-4 w-4'
        }`}
      >
        <path
          d="M8.5 3a5.5 5.5 0 1 0 3.473 9.766l3.63 3.63a.75.75 0 1 0 1.061-1.06l-3.63-3.631A5.5 5.5 0 0 0 8.5 3Zm-4 5.5a4 4 0 1 1 8 0 4 4 0 0 1-8 0Z"
          fill="currentColor"
        />
      </svg>

      <Combobox.Input
        bind:ref={inputEl}
        id={inputId}
        type="text"
        inputmode="search"
        enterkeyhint="search"
        data-search-ready={isHydrated ? 'true' : 'false'}
        placeholder={isHero ? '' : 'Search Geary...'}
        onfocus={() => {
          isFocused = true;
          isOpen = true;
          void ensureIndexLoaded();
        }}
        onblur={() => {
          isFocused = false;
        }}
        oninput={(event) => {
          const nextValue = (event.currentTarget as HTMLInputElement).value;
          query = nextValue;
          activeIndex = -1;
          keyboardMoved = false;
          isOpen = nextValue.trim().length > 0 || fetchError;
          void ensureIndexLoaded();
        }}
        onkeydown={handleInputKeyDown}
        class={`w-full bg-surface-card text-ink-primary placeholder:text-ink-muted transition-colors duration-150 focus:outline-none ${
          isHero
            ? 'h-[52px] rounded-[calc(0.75rem-1.5px)] border-0 pl-11 pr-14 text-base'
            : 'h-10 rounded-lg border border-border-strong pl-9 pr-9 sm:pr-12 text-base sm:text-sm focus:border-brand-crimson focus:ring-2 focus:ring-brand-crimson/20'
        }`}
      />

      {#if isHero && query.length === 0}
        <span
          aria-hidden="true"
          class={`pointer-events-none absolute left-11 right-14 truncate text-left text-base text-ink-muted transition-opacity duration-300 ease-in-out ${
            placeholderVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {HERO_PLACEHOLDERS[placeholderIndex]}
        </span>
      {/if}

      {#if query.length > 0}
        <button
          type="button"
          aria-label="Clear search"
          onclick={() => {
            query = '';
            activeIndex = -1;
            isOpen = false;
            inputEl?.focus();
          }}
          class={`inline-flex items-center justify-center rounded-md text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary transition-colors ${
            isHero ? 'absolute right-2.5 h-8 w-8' : 'absolute right-1.5 h-7 w-7'
          }`}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4">
            <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
          </svg>
        </button>
      {:else if enableGlobalShortcut}
        <kbd
          aria-hidden="true"
          class={`pointer-events-none hidden sm:inline-flex items-center justify-center rounded border border-border-subtle bg-surface-subtle font-mono text-xs font-medium text-ink-secondary ${
            isHero ? 'absolute right-3.5 px-2 py-0.5' : 'absolute right-2.5 px-1.5 py-0.5'
          }`}
        >
          /
        </kbd>
      {/if}
    </div>
  </div>

  {#if showPanel}
    <div bind:this={panelEl} transition:fade={{ duration: reducedMotion ? 0 : 140 }}
      class={`z-50 mt-2 rounded-xl border border-border-subtle bg-surface-card shadow-lg max-h-[400px] overflow-y-auto ${
        isHero ? 'absolute inset-x-0 top-full' : 'fixed inset-x-4 top-[4.25rem] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:w-[24rem]'
      }`}
    >
      <Combobox.ContentStatic id={panelId} aria-label="Search results" class="geary-popover"
        onInteractOutside={(event) => { if (event.target instanceof Node && panelEl?.contains(event.target)) event.preventDefault(); }}
      >
        {#if isLoading && items.length === 0}
          <Combobox.Item value="__loading__" disabled class="px-4 py-5 text-sm text-ink-secondary">Loading search index...</Combobox.Item>
        {:else if fetchError}
          <Combobox.Item value="__error__" disabled class="px-4 pt-4 text-sm font-medium text-ink-primary">Search index couldn't load right now.</Combobox.Item>
        {:else if results.length > 0}
          <div class="divide-y divide-border-subtle">
            {#each results as item, index (item.key)}
              <Combobox.Item value={item.key} label={item.title} onHighlight={() => activeIndex = index} class="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-brand-crimson-wash data-highlighted:bg-brand-crimson-wash">
                {#snippet child({ props })}
                  <a {...props} href={item.href}
                    onpointerdown={(event) => { if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) typeof props.onpointerdown === 'function' && props.onpointerdown(event); }}
                    onpointerup={(event) => { if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) typeof props.onpointerup === 'function' && props.onpointerup(event); }}
                    onclick={(event) => { if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) event.preventDefault(); }}
                  >
                    <div class="min-w-0 flex-1">
                      <p class="text-sm font-semibold text-ink-primary">{item.title}</p>
                      <p class="mt-0.5 line-clamp-1 text-xs text-ink-secondary">{item.preview}</p>
                    </div>
                    <span class="shrink-0 text-xs font-medium text-ink-muted">
                      {item.typeLabel}
                    </span>
                  </a>
                {/snippet}
              </Combobox.Item>
            {/each}
          </div>
        {:else}
          <Combobox.Item value="__empty__" disabled class="px-4 py-4 text-sm text-ink-primary">No results matched <span class="font-semibold">“{trimmedQuery}”</span>.</Combobox.Item>
        {/if}
      </Combobox.ContentStatic>
      {#if fetchError && !(isLoading && items.length === 0)}
        <div class="space-y-3 p-4 text-left">
          <button type="button" onclick={() => void ensureIndexLoaded(true)} class="inline-flex min-h-[36px] items-center rounded-lg border border-brand-crimson bg-brand-crimson-wash px-3 py-1.5 text-xs font-semibold text-brand-crimson hover:bg-brand-crimson-solid hover:text-white transition-colors">Retry search</button>
          <div class="border-t border-border-subtle pt-3">
            <p class="mb-2 text-xs font-medium text-ink-secondary">Browse by category instead:</p>
            <div class="flex flex-wrap gap-1.5">
              {#each dynamicCategories as category (category.slug)}
                <a href={`/guides?category=${category.slug}`} class="inline-flex items-center rounded-full border border-border-subtle bg-canvas-paper px-3 py-1 text-xs font-medium text-ink-primary hover:border-brand-crimson hover:text-brand-crimson transition-colors">{category.title}</a>
              {/each}
            </div>
          </div>
        </div>
      {/if}
    </div>
  {/if}
</div>
</Combobox.Root>
