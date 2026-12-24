<script lang="ts">
  import { setContext, type Snippet } from 'svelte';
  import { workspaceHeaderActions, type RegisterWorkspaceActions, type WorkspaceHeaderOptions } from '#lib/components/admin/workspace-header';

  let activeHeaderToken: object | undefined;
  let headerActions = $state<Snippet>();
  let headerTrailingActions = $state<Snippet>();
  let headerOptions = $state<WorkspaceHeaderOptions>();
  setContext<RegisterWorkspaceActions>(workspaceHeaderActions, (actions, trailingActions, options) => {
    const token = {};
    activeHeaderToken = token;
    headerActions = actions;
    headerTrailingActions = trailingActions;
    headerOptions = options;
    return () => {
      if (activeHeaderToken === token) {
        activeHeaderToken = undefined;
        headerActions = undefined;
        headerTrailingActions = undefined;
        headerOptions = undefined;
      }
    };
  });
  import type { LayoutProps } from './$types';
  import { navigating, page } from '$app/state';
  import { Popover } from 'bits-ui';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import ThemeToggle from '#lib/components/ThemeToggle.svelte';

  const { data, children }: LayoutProps = $props();
  const pathname = $derived(page.url.pathname.replace(/\/+$/, '') || '/admin');
  const isCalendarWorkspace = $derived(pathname === '/admin/calendar');
  const isMapWorkspace = $derived(pathname === '/admin/map');
  const isSplitWorkspace = $derived(
    pathname === '/admin/articles/new' ||
      /^\/admin\/articles\/[^/]+$/.test(pathname) ||
      pathname === '/admin/documents/new' ||
      /^\/admin\/documents\/[^/]+$/.test(pathname) ||
      pathname === '/admin/calendar' ||
      pathname === '/admin/map',
  );
  const managementPaths = [
    '/admin', '/admin/articles', '/admin/documents', '/admin/directories', '/admin/references', '/admin/contributions', '/admin/users',
  ];
  const isManagementPage = $derived(managementPaths.includes(pathname));
  const isLockedViewport = $derived(isSplitWorkspace);
  const isContributionsWorkspace = $derived(/^\/admin\/contributions(?:\/|$)/.test(pathname));
  let mobileNavigationOpen = $state(false);
  const isNavigating = $derived(
    Boolean(navigating.to && (navigating.to.url.pathname.replace(/\/+$/, '') || '/admin') !== pathname),
  );

  const navLinks = $derived.by(() => {
    const items = [
      { label: 'Overview', href: '/admin', icon: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z' },
      { label: 'Student Guides', href: '/admin/articles', icon: 'M6 3h9l4 4v14H6z M14 3v5h5 M9 12h7 M9 16h7' },
      { label: 'Documents', href: '/admin/documents', icon: 'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z M14 2v4a2 2 0 0 0 2 2h4 M9 13h6 M9 17h6' },
      { label: 'Directories', href: '/admin/directories', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75' },
      { label: 'References', href: '/admin/references', icon: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71 M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71' },
      { label: 'Calendar', href: '/admin/calendar', icon: 'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16' },
      { label: 'Campus Map', href: '/admin/map', icon: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15 M15 6v15' },
      { label: 'Contributions', href: '/admin/contributions', icon: 'M4 4h16v13H8l-4 3z M8 9h8 M8 13h5' },
    ];
    if (data.adminUser?.role === 'admin') {
      items.push({ label: 'Users', href: '/admin/users', icon: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M20 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75' });
    }
    return items;
  });

  const accountName = $derived(data.adminUser?.role === 'admin'
    ? `@${data.adminUser.githubLogin}`
    : data.adminUser?.githubLogin ?? '',
  );

  const workspaceTitle = $derived(
    pathname === '/admin/account'
      ? 'Account Settings'
      : navLinks.find((link) => isActive(link.href))?.label ?? 'Admin',
  );

  function isActive(href: string): boolean {
    if (href === '/admin') return pathname === '/admin';
    return pathname === href || pathname.startsWith(`${href}/`);
  }
</script>

<SeoHead
  title={pathname === '/admin/login'
    ? 'Geary Login'
    : pathname.startsWith('/admin/invite/')
      ? 'Geary Invite'
      : 'Admin - Geary'}
  description="Geary content management dashboard."
  canonicalUrl={new URL(pathname, data.siteOrigin).href}
  ogImageUrl={new URL('/og-image.png', data.siteOrigin).href}
  noindex={true}
/>

{#snippet navigation()}
  {#each navLinks as link (link.href)}
    <a
      href={link.href}
      aria-current={isActive(link.href) ? 'page' : undefined}
      onclick={() => (mobileNavigationOpen = false)}
      class={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium motion-safe:transition-colors ${isActive(link.href)
        ? 'bg-brand-crimson-wash font-semibold text-brand-crimson'
        : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary'}`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" class="size-5 shrink-0"><path d={link.icon} /></svg>
      <span class="flex-1">{link.label}</span>
      {#if link.href === '/admin/contributions'}
        {#await data.newContributions then count}
          {#if count > 0}
            <span class="rounded-full bg-brand-crimson-wash px-2 py-0.5 text-xs text-brand-crimson" aria-label={`${count} new contributions`}>{count}</span>
          {/if}
        {/await}
      {/if}
    </a>
  {/each}
{/snippet}

{#if data.adminUser}
  <div class={`flex min-h-dvh flex-col bg-canvas-paper lg:flex-row ${isCalendarWorkspace ? 'h-dvh overflow-hidden' : isLockedViewport ? 'lg:h-dvh lg:overflow-hidden' : ''}`}>
    <aside class="hidden h-dvh w-56 shrink-0 flex-col border-r border-border-subtle bg-surface-card lg:sticky lg:top-0 lg:flex">
      <a href="/admin" class="flex h-16 shrink-0 items-center gap-2.5 border-b border-border-subtle px-5 font-heading text-base font-bold text-ink-primary hover:text-brand-crimson">
        <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" class="h-8 w-8 shrink-0">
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
        <span>Geary <span class="font-normal text-ink-muted">Admin</span></span>
      </a>
      <nav aria-label="Admin navigation" class="flex min-h-0 flex-col gap-1 overflow-y-auto p-3">
        {@render navigation()}
      </nav>
    </aside>

    <div class="flex min-h-0 min-w-0 flex-1 flex-col">
      <header class={`sticky top-0 z-30 grid shrink-0 items-center gap-x-2 border-b border-border-subtle bg-surface-card px-4 sm:gap-x-4 sm:px-6 lg:px-8 ${isCalendarWorkspace ? 'grid-cols-[minmax(0,1fr)_auto_auto] lg:grid-cols-[minmax(0,1fr)_auto_auto_auto]' : isMapWorkspace || headerActions ? 'grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_auto_auto]' : 'grid-cols-[minmax(0,1fr)_auto]'}`}>
        <div class={`flex h-16 min-w-0 items-center gap-2.5 ${isCalendarWorkspace ? 'col-span-2 lg:col-span-1' : ''}`}>
          <div class="lg:hidden">
            <Popover.Root bind:open={mobileNavigationOpen}>
              <Popover.Trigger aria-label="Admin navigation" class="flex size-11 cursor-pointer items-center justify-center rounded-lg text-ink-primary hover:bg-surface-subtle">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" class="size-5"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content aria-label="Admin navigation" sideOffset={8} align="start" class="geary-popover z-50 max-h-[70dvh] w-56 overflow-y-auto rounded-xl border border-border-subtle bg-surface-card p-2 shadow-lg">
                  <nav aria-label="Admin mobile navigation" class="flex flex-col gap-1">
                    {@render navigation()}
                  </nav>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </div>
          {#if headerOptions?.backHref}
            <a
              href={headerOptions.backHref}
              class="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-border-subtle px-2.5 text-xs font-medium text-ink-secondary hover:border-brand-crimson hover:text-brand-crimson"
            >
              <span aria-hidden="true">←</span>
              <span>Back</span>
            </a>
          {/if}
          {#if isManagementPage || isMapWorkspace || isCalendarWorkspace || headerOptions?.title}
            <h1 class="min-w-0 truncate font-heading text-lg font-bold leading-tight text-ink-primary sm:text-xl">{headerOptions?.title ?? (isCalendarWorkspace ? 'Academic Calendar' : workspaceTitle)}</h1>
          {:else}
            <span class="min-w-0 truncate font-heading text-lg font-bold leading-tight text-ink-primary sm:text-xl">{workspaceTitle}</span>
          {/if}
        </div>
        {#if isMapWorkspace || isCalendarWorkspace || headerActions}
          <div class="col-span-2 col-start-1 row-start-2 flex min-h-11 items-center border-t border-border-subtle py-1.5 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:min-h-0 lg:border-0 lg:py-0">
            {@render headerActions?.()}
          </div>
        {/if}
        <div class={`row-start-1 flex shrink-0 items-center gap-1.5 sm:gap-2 ${isCalendarWorkspace ? 'col-start-3' : isMapWorkspace || headerActions ? 'col-start-2 lg:col-start-3' : 'col-start-2'}`}>
          <ThemeToggle />
          <Popover.Root>
            <Popover.Trigger
              aria-label={`Account menu for ${accountName}`}
              class="group flex min-h-11 min-w-11 cursor-pointer items-center gap-2 rounded-lg border border-border-subtle bg-surface-card px-2.5 text-xs font-medium text-ink-primary hover:border-brand-crimson"
            >
              {#if data.adminUser.avatarUrl}
                <img
                  src={data.adminUser.avatarUrl}
                  alt=""
                  class="size-5 rounded-full object-cover"
                />
              {:else}
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" class="size-5 shrink-0">
                  <circle cx="12" cy="8" r="3.5" /><path d="M5 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2" />
                </svg>
              {/if}
              <span class="hidden max-w-40 truncate text-left sm:block">{accountName}</span>
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="h-3.5 w-3.5 shrink-0 text-ink-muted motion-safe:transition-transform motion-safe:duration-200 group-data-[state=open]:rotate-180">
                <path d="m5 7.5 5 5 5-5" />
              </svg>
            </Popover.Trigger>
            <Popover.Content
              align="end"
              side="bottom"
              sideOffset={8}
              class="geary-popover z-50 w-52 origin-top-right rounded-xl border border-border-subtle bg-surface-card p-2 shadow-lg"
            >
              <div class="flex items-center justify-between gap-2 border-b border-border-subtle px-2.5 py-2">
                <p class="min-w-0 truncate text-sm font-semibold text-ink-primary">{accountName}</p>
                <span class="shrink-0 rounded bg-surface-subtle px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-ink-muted">
                  {data.adminUser.role}
                </span>
              </div>
              <div class="mt-1.5 space-y-1">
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
        </div>
        {#if isCalendarWorkspace}
          <div class="col-start-3 row-start-2 flex min-h-11 items-center justify-end border-t border-border-subtle py-1.5 lg:col-start-4 lg:row-start-1 lg:border-0 lg:py-0">
            {@render headerTrailingActions?.()}
          </div>
        {/if}
      </header>

      <div
        class:admin-contributions-workspace={isContributionsWorkspace}
        class={isCalendarWorkspace
          ? 'flex min-h-0 min-w-0 w-full flex-1 flex-col overflow-hidden'
          : isSplitWorkspace
          ? 'flex min-h-0 w-full flex-1 flex-col px-4 py-4 sm:px-6'
          : isManagementPage || isContributionsWorkspace
            ? 'w-full min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8'
            : 'mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6 lg:px-8'}
      >
        {#if isNavigating}
          <div
            role="status"
            aria-label="Loading admin page"
            class="geary-loader-fade flex min-h-[50vh] w-full items-center justify-center"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 32 32"
              fill="none"
              class="h-10 w-10 motion-safe:animate-[spin_1.2s_linear_infinite]"
            >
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
          </div>
        {:else}
          {@render children()}
        {/if}
      </div>
    </div>
  </div>
{:else}
  {@render children()}
{/if}

<style>
  :global(html:has(.admin-contributions-workspace)) { scrollbar-gutter: stable; }

  @media (prefers-reduced-motion: no-preference) {
    .geary-loader-fade {
      animation: geary-loader-in 120ms ease-out 100ms both;
    }
  }
  @keyframes geary-loader-in {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }
</style>
