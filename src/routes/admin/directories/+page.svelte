<script lang="ts">
  import type { PageData } from './$types';

  const { data }: { data: PageData } = $props();
</script>

<div class="flex min-h-0 flex-1 flex-col">
  <div class="flex shrink-0 flex-wrap items-center justify-between gap-3">
    <div>
      <h1 class="font-heading text-2xl font-bold text-ink-primary">Directories</h1>
      <p class="mt-1 text-sm text-ink-secondary">
        Manage directory collections, verification status, and individual records.
      </p>
    </div>

    <a
      href="/admin/directories/new"
      class="inline-flex h-10 items-center rounded-lg bg-brand-crimson-solid px-4 text-sm font-semibold text-white hover:bg-brand-crimson-hover"
    >
      + New Directory
    </a>
  </div>

  <div class="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
    {#each data.directories as dir (dir.slug)}
      <a
        href={`/admin/directories/${dir.slug}`}
        class="group flex flex-col justify-between rounded-xl border border-border-subtle bg-surface-card p-5 transition-colors hover:border-brand-crimson"
      >
        <div>
          <div class="flex items-center justify-between gap-2">
            <h2 class="font-heading text-base font-bold text-ink-primary group-hover:text-brand-crimson">
              {dir.title}
            </h2>
            {#if dir.freshness.status === 'current'}
              <span class="inline-flex rounded bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700 [.dark_&]:text-emerald-300">
                {dir.freshness.score}%
              </span>
            {:else if dir.freshness.status === 'aging'}
              <span class="inline-flex rounded bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 [.dark_&]:text-amber-300">
                {dir.freshness.score}%
              </span>
            {:else}
              <span class="inline-flex rounded bg-brand-crimson-wash px-2 py-0.5 text-xs font-medium text-brand-crimson">
                {dir.freshness.score}%
              </span>
            {/if}
          </div>
          <p class="mt-1.5 text-xs leading-relaxed text-ink-secondary">{dir.description}</p>
        </div>

        <div class="mt-4 flex items-center justify-between border-t border-border-subtle pt-3 text-xs text-ink-muted">
          <span>{dir.recordCount} records</span>
          <span>Updated {dir.updatedDate}</span>
        </div>
      </a>
    {/each}
  </div>
</div>
