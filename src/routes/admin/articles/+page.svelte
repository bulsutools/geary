<script lang="ts">
  import { confirmResourceRemoval } from '#lib/admin-relationship-impact';
  import { enhance } from '$app/forms';
  import { Dialog, Popover } from 'bits-ui';
  import { CATEGORY_ICON_PATHS, CATEGORY_ICONS, type CategoryIcon } from '../../../data/categories';
  import type { FreshnessStatus } from '#lib/freshness';
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
  let query = $state('');
  let categoryFilter = $state('all');
  let statusFilter = $state<'all' | FreshnessStatus>('all');
  let sortBy = $state<'title' | 'freshness' | 'updated'>('title');
  let sortDir = $state<'asc' | 'desc'>('asc');
  let categoriesModalOpen = $state(false);
  let categoryNotice = $state<string | null>(null);
  let categoryIconDrafts = $state<Record<string, CategoryIcon>>({});
  let openIconPicker = $state<string | null>(null);

  $effect(() => {
    const next: Record<string, CategoryIcon> = {};
    for (const cat of data.categories) {
      next[cat.slug] = cat.icon;
    }
    categoryIconDrafts = next;
  });

  const filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    const list = data.articles.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && a.freshness.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortBy === 'freshness') {
        return (a.freshness.score - b.freshness.score) * dir || a.title.localeCompare(b.title);
      }
      if (sortBy === 'updated') {
        return a.updatedDate.localeCompare(b.updatedDate) * dir || a.title.localeCompare(b.title);
      }
      return a.title.localeCompare(b.title) * dir;
    });
  });
</script>

<div class="flex min-h-0 flex-1 flex-col">
  <h1 class="shrink-0 font-heading text-2xl font-bold text-ink-primary">Student Guides</h1>

  {#if form?.error}
    <p role="alert" class="mt-4 shrink-0 rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-2.5 text-sm text-brand-crimson">
      {form.error}
    </p>
  {/if}

  <div class="mt-4 flex shrink-0 flex-wrap items-center justify-between gap-3">
    <div class="flex flex-1 flex-wrap items-center gap-2.5">
      <input
        type="search"
        bind:value={query}
        placeholder="Filter by title, slug, or category..."
        class="h-10 w-full max-w-xs rounded-lg border border-border-strong bg-surface-card px-3.5 text-sm text-ink-primary placeholder:text-ink-muted"
      />
      <select
        bind:value={categoryFilter}
        aria-label="Filter by category"
        class="h-10 rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary"
      >
        <option value="all">All categories</option>
        {#each data.categories as cat (cat.slug)}
          <option value={cat.slug}>{cat.title}</option>
        {/each}
      </select>
      <select
        bind:value={statusFilter}
        aria-label="Filter by freshness"
        class="h-10 rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary"
      >
        <option value="all">All freshness</option>
        <option value="current">50%–100%</option>
        <option value="aging">1%–49%</option>
        <option value="stale">0%</option>
      </select>
      <div class="inline-flex items-center overflow-hidden rounded-lg border border-border-strong bg-surface-card">
        <select
          bind:value={sortBy}
          aria-label="Sort articles by"
          class="h-10 bg-transparent px-3 text-sm text-ink-primary focus:outline-none"
        >
          <option value="title">Sort: Title</option>
          <option value="freshness">Sort: Freshness</option>
          <option value="updated">Sort: Updated</option>
        </select>
        <button
          type="button"
          onclick={() => {
            sortDir = sortDir === 'asc' ? 'desc' : 'asc';
          }}
          aria-label={sortDir === 'asc' ? 'Sort ascending (click for descending)' : 'Sort descending (click for ascending)'}
          title={sortDir === 'asc' ? 'Ascending' : 'Descending'}
          class="flex h-10 w-9 cursor-pointer items-center justify-center border-l border-border-subtle text-sm font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
        >
          {sortDir === 'asc' ? '↑' : '↓'}
        </button>
      </div>
    </div>
    <div class="flex items-center gap-2.5">
      <button
        type="button"
        onclick={() => {
          categoryNotice = null;
          categoriesModalOpen = true;
        }}
        class="cursor-pointer rounded-lg border border-border-strong bg-surface-card px-4 py-2 text-sm font-semibold text-ink-primary hover:border-brand-crimson hover:text-brand-crimson"
      >
        Edit categories
      </button>
      <a
        href="/admin/articles/new"
        class="rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white hover:opacity-95"
      >
        New article
      </a>
    </div>
  </div>

  <div class="mt-4 min-h-0 flex-1 overflow-auto rounded-xl border border-border-subtle bg-surface-card [scrollbar-width:thin]">
    <table class="w-full text-left text-sm">
      <thead class="sticky top-0 z-10 border-b border-border-subtle bg-surface-subtle text-xs uppercase text-ink-muted">
        <tr>
          <th class="px-4 py-2.5">Title</th>
          <th class="px-4 py-2.5">Category</th>
          <th class="px-4 py-2.5">Freshness</th>
          <th class="px-4 py-2.5">Updated</th>
          <th class="px-4 py-2.5 text-right">Actions</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-border-subtle">
        {#each filtered as article (article.slug)}
          <tr>
            <td class="px-4 py-2.5">
              <a href={`/admin/articles/${article.slug}`} class="font-medium text-ink-primary hover:text-brand-crimson">
                {article.title}
              </a>
              <div class="text-xs text-ink-muted">/guides/{article.slug}</div>
            </td>
            <td class="px-4 py-2.5 text-ink-secondary">{article.category}</td>
            <td class="whitespace-nowrap px-4 py-2.5">
              {#if article.freshness.status === 'current'}
                <span class="inline-flex rounded bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  {article.freshness.score}%
                </span>
              {:else if article.freshness.status === 'aging'}
                <span class="inline-flex rounded bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                  {article.freshness.score}%
                </span>
              {:else}
                <span class="inline-flex rounded bg-brand-crimson-wash px-2 py-0.5 text-xs font-medium text-brand-crimson">
                  {article.freshness.score}%
                </span>
              {/if}
            </td>
            <td class="whitespace-nowrap px-4 py-2.5 text-xs text-ink-muted">{article.updatedDate}</td>
            <td class="whitespace-nowrap px-4 py-2.5 text-right">
              <div class="inline-flex items-center gap-2">
                <a
                  href={`/admin/articles/${article.slug}`}
                  class="rounded border border-border-subtle px-2.5 py-1 text-xs font-medium text-ink-secondary hover:border-brand-crimson hover:text-brand-crimson"
                >
                  Edit
                </a>
                <form method="POST" action="?/delete" use:enhance={async ({ cancel }) => {
                  if (!await confirmResourceRemoval({ domain: 'guide', id: article.slug })) cancel();
                }}>
                  <input type="hidden" name="slug" value={article.slug} />
                  <button
                    type="submit"
                    class="cursor-pointer rounded border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:bg-brand-crimson-wash"
                  >
                    Delete
                  </button>
                </form>
              </div>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

<Dialog.Root bind:open={categoriesModalOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
    <Dialog.Content class="fixed left-1/2 top-1/2 z-50 flex max-h-[85dvh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-border-subtle bg-surface-card p-6 text-ink-primary shadow-2xl">
      <div class="flex items-center justify-between gap-3">
        <Dialog.Title class="font-heading text-lg font-bold text-ink-primary">
          Edit Categories
        </Dialog.Title>
        <Dialog.Close type="button" aria-label="Close" class="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink-primary">
          ✕
        </Dialog.Close>
      </div>

      {#if categoryNotice}
        <p class="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          {categoryNotice}
        </p>
      {/if}

      <div class="mt-4 min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1 [scrollbar-width:thin]">
        {#if data.categories.length === 0}
          <p class="py-6 text-center text-sm text-ink-muted">No categories yet.</p>
        {:else}
          <div class="grid grid-cols-[44px_minmax(0,1fr)_148px_60px] items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            <span>Icon</span>
            <span>Category</span>
            <span>Default Freshness</span>
            <span class="text-right">Action</span>
          </div>
          {#each data.categories as cat (cat.slug)}
            {@const currentIcon = categoryIconDrafts[cat.slug] ?? cat.icon}
            <form
              method="POST"
              action="?/saveCategory"
              use:enhance={() => {
                return async ({ result, update }) => {
                  await update();
                  if (result.type === 'success') {
                    categoryNotice = `Saved category "${cat.slug}".`;
                  }
                };
              }}
              class="grid grid-cols-[44px_minmax(0,1fr)_148px_60px] items-center gap-2 rounded-xl border border-border-subtle bg-canvas-paper p-2.5"
            >
              <input type="hidden" name="currentSlug" value={cat.slug} />
              <input type="hidden" name="icon" value={currentIcon} />
              <Popover.Root
                open={openIconPicker === cat.slug}
                onOpenChange={(open) => {
                  openIconPicker = open ? cat.slug : null;
                }}
              >
                <Popover.Trigger
                  type="button"
                  aria-label={`Choose icon for ${cat.title}`}
                  title={currentIcon}
                  class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border-strong bg-brand-crimson-wash text-brand-crimson hover:border-brand-crimson"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5">
                    <path d={CATEGORY_ICON_PATHS[currentIcon]} />
                  </svg>
                </Popover.Trigger>
                <Popover.Content
                  align="start"
                  sideOffset={6}
                  class="geary-popover z-[60] grid w-52 grid-cols-5 gap-1.5 rounded-xl border border-border-subtle bg-surface-card p-2 shadow-xl"
                >
                  {#each CATEGORY_ICONS as iconOption (iconOption)}
                    <button
                      type="button"
                      title={iconOption}
                      aria-label={iconOption}
                      onclick={() => {
                        categoryIconDrafts = { ...categoryIconDrafts, [cat.slug]: iconOption };
                        openIconPicker = null;
                      }}
                      class={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                        currentIcon === iconOption
                          ? 'border-brand-crimson bg-brand-crimson-wash text-brand-crimson'
                          : 'border-transparent text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary'
                      }`}
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5">
                        <path d={CATEGORY_ICON_PATHS[iconOption]} />
                      </svg>
                    </button>
                  {/each}
                </Popover.Content>
              </Popover.Root>
              <input
                type="text"
                name="nextSlug"
                value={cat.slug}
                required
                aria-label={`Category slug for ${cat.title}`}
                class="h-9 min-w-0 w-full rounded-lg border border-border-strong bg-surface-card px-2.5 text-sm text-ink-primary"
              />
              <select
                name="defaultFreshnessMode"
                value={cat.defaultFreshnessMode}
                aria-label={`Default freshness type for ${cat.title}`}
                class="h-9 w-full rounded-lg border border-border-strong bg-surface-card px-2 text-xs text-ink-primary"
              >
                <option value="auto">Auto</option>
                <option value="time-sensitive">Time-sensitive</option>
                <option value="evergreen">Evergreen</option>
              </select>
              <button
                type="submit"
                class="h-9 cursor-pointer rounded-lg bg-brand-crimson-solid px-3 text-xs font-semibold text-white hover:opacity-95"
              >
                Save
              </button>
            </form>
          {/each}
        {/if}
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
