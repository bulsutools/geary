<script lang="ts">
  import type { LayoutProps } from './$types';
  import { navigating, page } from '$app/state';
  import { Popover } from 'bits-ui';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import ThemeToggle from '#lib/components/ThemeToggle.svelte';

  const { data, children }: LayoutProps = $props();
  const pathname = $derived(page.url.pathname.replace(/\/+$/, '') || '/admin');
  const isSplitWorkspace = $derived(
    pathname === '/admin/articles/new' ||
      /^\/admin\/articles\/[^/]+$/.test(pathname) ||
      pathname === '/admin/calendar' ||
      pathname === '/admin/map',
  );
  const isFixedContainer = $derived(pathname === '/admin' || pathname === '/admin/articles');
  const isLockedViewport = $derived(isSplitWorkspace || isFixedContainer);
  const isNavigating = $derived(
    Boolean(navigating.to && (navigating.to.url.pathname.replace(/\/+$/, '') || '/admin') !== pathname),
  );

  const navLinks = $derived.by(() => {
    const items = [
      { label: 'Overview', href: '/admin' },
      { label: 'Articles', href: '/admin/articles' },
      { label: 'Calendar', href: '/admin/calendar' },
      { label: 'Campus Map', href: '/admin/map' },
    ];
    if (data.adminUser?.role === 'admin') {
      items.push({ label: 'Users', href: '/admin/users' });
    }
    return items;
  });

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

{#if data.adminUser}
  <div class={isLockedViewport ? 'flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden' : ''}>
  <header class="sticky top-0 z-30 shrink-0 border-b border-border-subtle bg-surface-card">
    <div class="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
      <div class="flex items-center gap-6">
        <a href="/admin" class="inline-flex items-center gap-2.5 font-heading text-base font-bold text-ink-primary hover:text-brand-crimson transition-colors duration-150">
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
          <span>Geary</span>
        </a>
        <nav aria-label="Admin navigation" class="hidden sm:flex items-center gap-1">
          {#each navLinks as link (link.href)}
            <a
              href={link.href}
              aria-current={isActive(link.href) ? 'page' : undefined}
              class={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                isActive(link.href)
                  ? 'bg-brand-crimson-wash font-semibold text-brand-crimson'
                  : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary'
              }`}
            >
              {link.label}
            </a>
          {/each}
        </nav>
      </div>

      <div class="flex items-center gap-2.5">
        <ThemeToggle />
        <Popover.Root>
          <Popover.Trigger
            aria-label="Account menu"
            class="group flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border-subtle bg-surface-card px-2.5 text-xs font-medium text-ink-primary hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
          >
            {#if data.adminUser.avatarUrl}
              <img
                src={data.adminUser.avatarUrl}
                alt=""
                class="h-5 w-5 rounded-full object-cover"
              />
            {/if}
            <span class="max-w-28 truncate">{data.adminUser.role === 'admin' ? `@${data.adminUser.githubLogin}` : data.adminUser.githubLogin}</span>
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
              <p class="min-w-0 truncate text-sm font-semibold text-ink-primary">{data.adminUser.role === 'admin' ? `@${data.adminUser.githubLogin}` : data.adminUser.githubLogin}</p>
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
    </div>
    <nav aria-label="Admin mobile navigation" class="flex gap-1 overflow-x-auto border-t border-border-subtle px-4 py-2 sm:hidden">
      {#each navLinks as link (link.href)}
        <a
          href={link.href}
          aria-current={isActive(link.href) ? 'page' : undefined}
          class={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium ${
            isActive(link.href)
              ? 'bg-brand-crimson-wash font-semibold text-brand-crimson'
              : 'text-ink-secondary'
          }`}
        >
          {link.label}
        </a>
      {/each}
    </nav>
  </header>

  <div
    class={isSplitWorkspace
      ? 'flex min-h-0 flex-1 w-full flex-col px-4 py-4 sm:px-6'
      : isFixedContainer
        ? 'mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6 lg:px-8'
        : 'mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8'}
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
{:else}
  {@render children()}
{/if}

<style>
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
