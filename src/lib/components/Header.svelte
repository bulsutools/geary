<script lang="ts">
  import { beforeNavigate } from '$app/navigation';
  import { BOOTH_DIRECTORY_ENABLED } from '#lib/event-config';
  import { Popover, Collapsible } from 'bits-ui';
  import type { CategorySlug } from '../../data/categories';
  import SearchBar from './SearchBar.svelte';
  import ThemeToggle from './ThemeToggle.svelte';

  export type NavSection = 'home' | 'articles' | 'documents' | 'directories' | 'calendar' | 'contribute' | 'map' | 'about' | 'booths' | 'gwa-calculator';

  export interface HeaderAdminUser {
    githubLogin: string;
    role: 'admin' | 'editor';
    avatarUrl?: string;
  }

  interface Props {
    activeCategory?: CategorySlug;
    activeNav?: NavSection;
    headerSearchShortcut?: boolean;
    adminUser?: HeaderAdminUser | null;
  }

  const { activeCategory, activeNav, headerSearchShortcut = true, adminUser = null }: Props = $props();

  const EXPLORE_LINKS = [
    { label: 'Student Guides', href: '/guides', key: 'articles' as const, icon: 'M12 7v14 M3 18V5a2 2 0 0 1 2-2h2a5 5 0 0 1 5 4 5 5 0 0 1 5-4h2a2 2 0 0 1 2 2v13a1 1 0 0 1-1 1h-3a5 5 0 0 0-5 2 5 5 0 0 0-5-2H4a1 1 0 0 1-1-1Z' },
    { label: 'Documents', href: '/documents', key: 'documents' as const, icon: 'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z M14 2v4a2 2 0 0 0 2 2h4 M9 13h6 M9 17h6' },
    { label: 'Directories', href: '/directories', key: 'directories' as const, icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75' },
    { label: 'Academic Calendar', href: '/calendar', key: 'calendar' as const, icon: 'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16' },
    { label: 'Campus Map', href: '/map', key: 'map' as const, icon: 'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z' },
    { label: 'GWA Calculator', href: 'https://gwa-calculator.bulsu.tools/', key: 'gwa-calculator' as const, icon: 'M5 3h14v18H5z M8 6h8v3H8z M8 13h.01 M12 13h.01 M16 13h.01 M8 17h.01 M12 17h.01 M16 17h.01' },
  ];

  const MISC_LINKS = [
    { label: 'Geary API', key: 'api', disabled: true, icon: 'M8 8 4 12l4 4 M16 8l4 4-4 4 M14 4l-4 16' },
    { label: 'About Geary', href: '/about', key: 'about', icon: 'M12 17v-5 M12 8h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z' },
    { label: 'Contribute', href: '/contribute', key: 'contribute', icon: 'M12 5v14 M5 12h14' },
  ];

  const currentSection = $derived(activeNav ?? (activeCategory ? 'articles' : undefined));
  const isHome = $derived(activeNav === 'home');

  let mobileOpen = $state(false);
  let exploreOpen = $state(false);
  let mobileExploreOpen = $state(false);
  let miscOpen = $state(false);
  let mobileMiscOpen = $state(false);
  let miscContainerEl: HTMLDivElement | undefined = $state();
  let miscTriggerEl: HTMLButtonElement | undefined = $state();
  let exploreContainerEl: HTMLDivElement | undefined = $state();
  let exploreTriggerEl: HTMLButtonElement | undefined = $state();

  // Reset menus before the destination is rendered.
  beforeNavigate(() => {
    mobileOpen = false;
    exploreOpen = false;
    mobileExploreOpen = false;
    miscOpen = false;
    mobileMiscOpen = false;
  });

  $effect(() => {
    if (!exploreOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !exploreContainerEl?.contains(event.target)) {
        exploreOpen = false;
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        exploreOpen = false;
        exploreTriggerEl?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  });

  $effect(() => {
    if (!miscOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !miscContainerEl?.contains(event.target)) miscOpen = false;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        miscOpen = false;
        miscTriggerEl?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  });

</script>

<header class="sticky top-0 z-40 border-b border-border-subtle bg-canvas-paper/95 backdrop-blur-sm">
  <Popover.Root bind:open={mobileOpen}>
  <div class="relative mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
    <div class="flex items-center gap-6 lg:gap-8">
      <a
        href="/"
        aria-label="Geary"
        class={isHome && !adminUser
          ? 'group absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 md:static md:translate-x-0 md:translate-y-0 inline-flex shrink-0 items-center gap-2.5 rounded-lg py-1 md:pr-1 text-ink-primary hover:text-brand-crimson transition-colors duration-150'
          : 'group inline-flex shrink-0 items-center gap-2.5 rounded-lg py-1 pr-1 text-ink-primary hover:text-brand-crimson transition-colors duration-150'}
      >
        <span class="relative inline-flex h-7 w-7 shrink-0 items-center justify-center">
          <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" class="h-7 w-7 shrink-0">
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
          <img
            src="/santa-hat.png"
            alt=""
            aria-hidden="true"
            class="pointer-events-none absolute -top-[21px] -left-[1px] h-[38px] w-[38px] -rotate-[14deg] max-w-none select-none"
          />
        </span>
        <span
          class={isHome && !adminUser
            ? 'font-heading text-lg font-extrabold tracking-tight'
            : 'sr-only md:not-sr-only font-heading text-lg font-extrabold tracking-tight'}
        >
          Geary
        </span>
      </a>

      <nav aria-label="Primary navigation" class="hidden items-center gap-1 md:flex lg:gap-2">
        <a href="/" aria-current={currentSection === 'home' ? 'page' : undefined} class={`rounded-lg px-3 py-1.5 text-sm font-medium ${currentSection === 'home' ? 'bg-brand-crimson-wash text-brand-crimson' : 'text-ink-secondary hover:bg-surface-subtle hover:text-brand-crimson'}`}>Home</a>
        <div bind:this={exploreContainerEl} class="relative">
          <button
            bind:this={exploreTriggerEl}
            type="button"
            aria-expanded={exploreOpen}
            aria-haspopup="true"
            onclick={() => (exploreOpen = !exploreOpen)}
            class={`flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium ${currentSection === 'articles' || currentSection === 'documents' || currentSection === 'directories' || currentSection === 'calendar' || currentSection === 'map' ? 'bg-brand-crimson-wash text-brand-crimson' : 'text-ink-secondary hover:bg-surface-subtle hover:text-brand-crimson'}`}
          >
            Student Resources
            <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" class="h-4 w-4"><path d="m4 6 4 4 4-4" /></svg>
          </button>
          <div
            inert={!exploreOpen}
            class={`absolute left-0 top-full z-50 mt-2 w-52 origin-top-left rounded-xl border border-border-subtle bg-surface-card p-1.5 shadow-lg motion-safe:transition-[opacity,transform,visibility] motion-safe:duration-150 ease-out ${
              exploreOpen
                ? 'visible pointer-events-auto translate-y-0 scale-100 opacity-100'
                : 'invisible pointer-events-none -translate-y-1 scale-[0.97] opacity-0'
            }`}
          >
            {#each EXPLORE_LINKS as item (item.key)}
              <a href={item.href} target={item.key === 'gwa-calculator' ? '_blank' : undefined} rel={item.key === 'gwa-calculator' ? 'noopener noreferrer' : undefined} aria-current={currentSection === item.key ? 'page' : undefined} class={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${currentSection === item.key ? 'bg-brand-crimson-wash font-semibold text-brand-crimson' : 'text-ink-primary hover:bg-surface-subtle'}`}>
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 shrink-0 text-ink-muted">
                  <path d={item.icon} />
                </svg>
                <span>{item.label}</span>
                {#if item.key === 'gwa-calculator'}<span aria-hidden="true" class="text-ink-muted">↗</span>{/if}
              </a>
            {/each}
          </div>
        </div>
        {#if BOOTH_DIRECTORY_ENABLED}<a href="/booths" aria-current={currentSection === 'booths' ? 'page' : undefined} class={`rounded-lg px-3 py-1.5 text-sm font-medium ${currentSection === 'booths' ? 'bg-brand-crimson-wash text-brand-crimson' : 'text-ink-secondary hover:bg-surface-subtle hover:text-brand-crimson'}`}>ALABFest</a>{/if}
        <div bind:this={miscContainerEl} class="relative">
          <button bind:this={miscTriggerEl} type="button" aria-expanded={miscOpen} aria-haspopup="true"
            onclick={() => (miscOpen = !miscOpen)}
            class={`flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium ${currentSection === 'about' || currentSection === 'contribute' ? 'bg-brand-crimson-wash text-brand-crimson' : 'text-ink-secondary hover:bg-surface-subtle hover:text-brand-crimson'}`}>
            Miscellaneous
            <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" class="h-4 w-4"><path d="m4 6 4 4 4-4" /></svg>
          </button>
          <div inert={!miscOpen} class={`absolute left-0 top-full z-50 mt-2 w-52 origin-top-left rounded-xl border border-border-subtle bg-surface-card p-1.5 shadow-lg motion-safe:transition-[opacity,transform,visibility] motion-safe:duration-150 ease-out ${miscOpen ? 'visible pointer-events-auto translate-y-0 scale-100 opacity-100' : 'invisible pointer-events-none -translate-y-1 scale-[0.97] opacity-0'}`}>
            {#each MISC_LINKS as item (item.key)}
              {#if item.disabled}
                <span aria-disabled="true" title="Coming soon" class="flex cursor-not-allowed items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-muted">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 shrink-0"><path d={item.icon} /></svg>
                  <span>{item.label}</span>
                </span>
              {:else}
                <a href={item.href} aria-current={currentSection === item.key ? 'page' : undefined} class={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${currentSection === item.key ? 'bg-brand-crimson-wash font-semibold text-brand-crimson' : 'text-ink-primary hover:bg-surface-subtle'}`}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 shrink-0 text-ink-muted"><path d={item.icon} /></svg>
                  <span>{item.label}</span>
                </a>
              {/if}
            {/each}
          </div>
        </div>
      </nav>
    </div>

    <div class="flex flex-1 md:flex-initial items-center justify-end gap-2 min-w-0">
      <ThemeToggle class="order-2 md:order-1" />

      {#if adminUser}
        <Popover.Root>
          <Popover.Trigger
            aria-label="Account menu"
            class="order-3 md:order-3 group flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border-subtle bg-surface-card px-2.5 text-xs font-medium text-ink-primary hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
          >
            {#if adminUser.avatarUrl}
              <img src={adminUser.avatarUrl} alt="" class="h-5 w-5 rounded-full object-cover" />
            {/if}
            <span class="hidden max-w-28 truncate sm:inline">
              {adminUser.role === 'admin' ? `@${adminUser.githubLogin}` : adminUser.githubLogin}
            </span>
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="h-3.5 w-3.5 text-ink-muted motion-safe:transition-transform motion-safe:duration-200 group-data-[state=open]:rotate-180">
              <path d="m5 7.5 5 5 5-5" />
            </svg>
          </Popover.Trigger>
          <Popover.Content
            align="end"
            sideOffset={8}
            class="geary-popover z-50 w-52 origin-top-right rounded-xl border border-border-subtle bg-surface-card p-2 shadow-lg"
          >
            <div class="flex items-center justify-between gap-2 border-b border-border-subtle px-2.5 py-2">
              <p class="min-w-0 truncate text-sm font-semibold text-ink-primary">
                {adminUser.role === 'admin' ? `@${adminUser.githubLogin}` : adminUser.githubLogin}
              </p>
              <span class="shrink-0 rounded bg-surface-subtle px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-ink-muted">
                {adminUser.role}
              </span>
            </div>
            <div class="mt-1.5 space-y-1">
              <a
                href="/admin"
                class="flex w-full items-center rounded-lg px-2.5 py-2 text-sm font-medium text-ink-primary hover:bg-surface-subtle hover:text-brand-crimson"
              >
                Admin Dashboard
              </a>
              <a
                href="/admin/account"
                class="flex w-full items-center rounded-lg px-2.5 py-2 text-sm font-medium text-ink-primary hover:bg-surface-subtle hover:text-brand-crimson"
              >
                Account Settings
              </a>
              <form method="POST" action="/admin/logout">
                <button
                  type="submit"
                  class="flex w-full cursor-pointer items-center rounded-lg px-2.5 py-2 text-left text-sm font-medium text-brand-crimson hover:bg-brand-crimson-wash"
                >
                  Sign out
                </button>
              </form>
            </div>
          </Popover.Content>
        </Popover.Root>
      {/if}

      <div
        class={isHome
          ? 'hidden md:block md:order-2 md:w-48 lg:w-60'
          : 'order-1 md:order-2 w-full flex-1 md:flex-initial md:w-48 lg:w-60'}
      >
        <SearchBar variant="header" enableGlobalShortcut={headerSearchShortcut} />
      </div>

      <Popover.Trigger
        id="mobile-menu-toggle"
        aria-label="Toggle site navigation"
        class="order-4 inline-flex md:hidden min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-border-subtle bg-surface-card text-ink-primary hover:border-brand-crimson hover:text-brand-crimson transition-colors duration-150"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-5 w-5">
          <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </Popover.Trigger>
    </div>
  </div>

  <Popover.ContentStatic id="mobile-nav-drawer" aria-label="Mobile navigation menu" onOpenAutoFocus={(event) => event.preventDefault()} class="geary-popover md:hidden absolute inset-x-0 top-full z-40 border-t border-b border-border-subtle bg-surface-card px-4 py-3 shadow-md">
  <nav aria-label="Mobile navigation">
    <ul class="space-y-1">
      <li><a href="/" aria-current={currentSection === 'home' ? 'page' : undefined} class={`flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium ${currentSection === 'home' ? 'bg-brand-crimson-wash text-brand-crimson' : 'text-ink-primary hover:bg-canvas-paper'}`}>Home</a></li>
      <li>
        <Collapsible.Root bind:open={mobileExploreOpen} class="group">
          <Collapsible.Trigger class={`flex w-full min-h-[44px] cursor-pointer items-center justify-between rounded-lg px-3 text-sm font-medium [&::-webkit-details-marker]:hidden ${currentSection === 'articles' || currentSection === 'documents' || currentSection === 'directories' || currentSection === 'calendar' || currentSection === 'map' ? 'bg-brand-crimson-wash text-brand-crimson' : 'text-ink-primary hover:bg-canvas-paper'}`}>Student Resources <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" class="h-4 w-4"><path d="m4 6 4 4 4-4" /></svg></Collapsible.Trigger>
          <Collapsible.Content class="geary-disclosure">
          <ul class="ml-3 origin-top border-l border-border-subtle pl-2">
            {#each EXPLORE_LINKS as item (item.key)}
              <li>
                <a href={item.href} target={item.key === 'gwa-calculator' ? '_blank' : undefined} rel={item.key === 'gwa-calculator' ? 'noopener noreferrer' : undefined} aria-current={currentSection === item.key ? 'page' : undefined} class={`flex min-h-[44px] items-center gap-2.5 rounded-lg px-3 text-sm ${currentSection === item.key ? 'font-semibold text-brand-crimson' : 'text-ink-primary hover:bg-canvas-paper'}`}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 shrink-0 text-ink-muted">
                    <path d={item.icon} />
                  </svg>
                  <span>{item.label}</span>
                  {#if item.key === 'gwa-calculator'}<span aria-hidden="true" class="text-ink-muted">↗</span>{/if}
                </a>
              </li>
            {/each}
          </ul>
          </Collapsible.Content>
        </Collapsible.Root>
      </li>
      {#if BOOTH_DIRECTORY_ENABLED}<li><a href="/booths" aria-current={currentSection === 'booths' ? 'page' : undefined} class={`flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium ${currentSection === 'booths' ? 'bg-brand-crimson-wash text-brand-crimson' : 'text-ink-primary hover:bg-canvas-paper'}`}>ALABFest</a></li>{/if}
      <li>
        <Collapsible.Root bind:open={mobileMiscOpen} class="group">
          <Collapsible.Trigger class={`flex w-full min-h-[44px] cursor-pointer items-center justify-between rounded-lg px-3 text-sm font-medium ${currentSection === 'about' || currentSection === 'contribute' ? 'bg-brand-crimson-wash text-brand-crimson' : 'text-ink-primary hover:bg-canvas-paper'}`}>Miscellaneous <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" class="h-4 w-4"><path d="m4 6 4 4 4-4" /></svg></Collapsible.Trigger>
          <Collapsible.Content class="geary-disclosure">
            <ul class="ml-3 origin-top border-l border-border-subtle pl-2">
              {#each MISC_LINKS as item (item.key)}
                <li>
                  {#if item.disabled}
                    <span aria-disabled="true" title="Coming soon" class="flex min-h-[44px] cursor-not-allowed items-center gap-2.5 rounded-lg px-3 text-sm text-ink-muted">
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 shrink-0"><path d={item.icon} /></svg>
                      <span>{item.label}</span>
                    </span>
                  {:else}
                    <a href={item.href} aria-current={currentSection === item.key ? 'page' : undefined} class={`flex min-h-[44px] items-center gap-2.5 rounded-lg px-3 text-sm ${currentSection === item.key ? 'font-semibold text-brand-crimson' : 'text-ink-primary hover:bg-canvas-paper'}`}>
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 shrink-0 text-ink-muted"><path d={item.icon} /></svg>
                      <span>{item.label}</span>
                    </a>
                  {/if}
                </li>
              {/each}
            </ul>
          </Collapsible.Content>
        </Collapsible.Root>
      </li>
    </ul>
  </nav>
  </Popover.ContentStatic>
  </Popover.Root>
</header>
