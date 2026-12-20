<script lang="ts">
  import { confirmResourceRemoval } from '#lib/admin-relationship-impact';
  import { enhance } from '$app/forms';
  import { DOCUMENT_CATEGORIES } from '#lib/document-schema';
  import type { ActionData, PageData } from './$types';

  const { data, form }: { data: PageData; form: ActionData } = $props();
  let query = $state('');
  let categoryFilter = $state('all');
  let freshnessFilter = $state('all');
  let sortBy = $state<'name' | 'updated-desc' | 'freshness-asc'>('name');

  const filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    const list = data.documents.filter((doc) => {
      if (categoryFilter !== 'all' && doc.category !== categoryFilter) return false;
      if (freshnessFilter !== 'all' && doc.freshness.status !== freshnessFilter) return false;
      if (!q) return true;
      return (
        doc.name.toLowerCase().includes(q) ||
        doc.slug.toLowerCase().includes(q) ||
        doc.categoryTitle.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'updated-desc') {
      return [...list].sort((a, b) => b.updatedDate.localeCompare(a.updatedDate));
    }
    if (sortBy === 'freshness-asc') {
      return [...list].sort((a, b) => a.freshness.score - b.freshness.score);
    }
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  });
</script>

<div class="flex min-h-0 flex-1 flex-col">
  <h1 class="shrink-0 font-heading text-2xl font-bold text-ink-primary">Documents</h1>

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
        placeholder="Filter by name, slug, or category..."
        class="h-10 w-full max-w-xs rounded-lg border border-border-strong bg-surface-card px-3.5 text-sm text-ink-primary placeholder:text-ink-muted"
      />
      <select
        bind:value={categoryFilter}
        aria-label="Filter by category"
        class="h-10 cursor-pointer rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary"
      >
        <option value="all">All categories</option>
        {#each DOCUMENT_CATEGORIES as cat (cat.slug)}
          <option value={cat.slug}>{cat.title}</option>
        {/each}
      </select>
      <select
        bind:value={freshnessFilter}
        aria-label="Filter by freshness"
        class="h-10 cursor-pointer rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary"
      >
        <option value="all">All freshness</option>
        <option value="current">Fresh (80–100%)</option>
        <option value="aging">Aging (40–79%)</option>
        <option value="stale">Stale (&lt; 40%)</option>
      </select>
      <select
        bind:value={sortBy}
        aria-label="Sort documents"
        class="h-10 cursor-pointer rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary"
      >
        <option value="name">Sort: Name (A–Z)</option>
        <option value="updated-desc">Sort: Recently updated</option>
        <option value="freshness-asc">Sort: Least fresh first</option>
      </select>
    </div>

    <a
      href="/admin/documents/new"
      class="inline-flex h-10 items-center rounded-lg bg-brand-crimson-solid px-4 text-sm font-semibold text-white hover:bg-brand-crimson-hover"
    >
      + New Document
    </a>
  </div>

  <div class="mt-4 min-h-0 flex-1 overflow-auto rounded-xl border border-border-subtle bg-surface-card [scrollbar-width:thin]">
    <table class="w-full text-left text-sm">
      <thead class="sticky top-0 z-10 border-b border-border-subtle bg-surface-subtle text-xs uppercase text-ink-muted">
        <tr>
          <th class="px-4 py-2.5">Document</th>
          <th class="px-4 py-2.5">Category</th>
          <th class="px-4 py-2.5">Fee / Time</th>
          <th class="px-4 py-2.5">Freshness</th>
          <th class="px-4 py-2.5">Updated</th>
          <th class="px-4 py-2.5 text-right">Actions</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-border-subtle">
        {#each filtered as doc (doc.slug)}
          <tr>
            <td class="px-4 py-2.5">
              <a href={`/admin/documents/${doc.slug}`} class="font-medium text-ink-primary hover:text-brand-crimson">
                {doc.name}
              </a>
              <div class="text-xs text-ink-muted">/documents/{doc.slug}</div>
            </td>
            <td class="px-4 py-2.5 text-ink-secondary">{doc.categoryTitle}</td>
            <td class="px-4 py-2.5 text-xs text-ink-secondary">
              {[doc.fee, doc.processingTime].filter(Boolean).join(' · ') || '—'}
            </td>
            <td class="whitespace-nowrap px-4 py-2.5">
              {#if doc.freshness.status === 'current'}
                <span class="inline-flex rounded bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700 [.dark_&]:text-emerald-300">
                  {doc.freshness.score}%
                </span>
              {:else if doc.freshness.status === 'aging'}
                <span class="inline-flex rounded bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 [.dark_&]:text-amber-300">
                  {doc.freshness.score}%
                </span>
              {:else}
                <span class="inline-flex rounded bg-brand-crimson-wash px-2 py-0.5 text-xs font-medium text-brand-crimson">
                  {doc.freshness.score}%
                </span>
              {/if}
            </td>
            <td class="whitespace-nowrap px-4 py-2.5 text-xs text-ink-muted">{doc.updatedDate}</td>
            <td class="whitespace-nowrap px-4 py-2.5 text-right">
              <div class="inline-flex items-center gap-2">
                <a
                  href={`/admin/documents/${doc.slug}`}
                  class="rounded border border-border-subtle px-2.5 py-1 text-xs font-medium text-ink-secondary hover:border-brand-crimson hover:text-brand-crimson"
                >
                  Edit
                </a>
                <form
                  method="POST"
                  action="?/delete"
                  use:enhance={async ({ cancel }) => {
                    if (!await confirmResourceRemoval({ domain: 'document', id: doc.slug })) cancel();
                  }}
                >
                  <input type="hidden" name="slug" value={doc.slug} />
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
