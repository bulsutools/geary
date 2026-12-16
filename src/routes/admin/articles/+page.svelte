<script lang="ts">
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
  let query = $state('');

  const filtered = $derived(
    query.trim()
      ? data.articles.filter(
          (a) =>
            a.title.toLowerCase().includes(query.trim().toLowerCase()) ||
            a.slug.toLowerCase().includes(query.trim().toLowerCase()) ||
            a.category.toLowerCase().includes(query.trim().toLowerCase()),
        )
      : data.articles,
  );
</script>

<div class="flex min-h-0 flex-1 flex-col">
  <h1 class="shrink-0 font-heading text-2xl font-bold text-ink-primary">Articles</h1>

  {#if form?.error}
    <p role="alert" class="mt-4 shrink-0 rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-2.5 text-sm text-brand-crimson">
      {form.error}
    </p>
  {/if}

  <div class="mt-4 flex shrink-0 flex-wrap items-center justify-between gap-3">
    <input
      type="search"
      bind:value={query}
      placeholder="Filter articles by title, slug, or category..."
      class="h-10 w-full max-w-md rounded-lg border border-border-strong bg-surface-card px-3.5 text-sm text-ink-primary placeholder:text-ink-muted"
    />
    <a
      href="/admin/articles/new"
      class="rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white hover:opacity-95"
    >
      New article
    </a>
  </div>

  <div class="mt-4 min-h-0 flex-1 overflow-auto rounded-xl border border-border-subtle bg-surface-card [scrollbar-width:thin]">
    <table class="w-full text-left text-sm">
      <thead class="sticky top-0 z-10 border-b border-border-subtle bg-surface-subtle text-xs uppercase text-ink-muted">
      <tr>
        <th class="px-4 py-2.5">Title</th>
        <th class="px-4 py-2.5">Category</th>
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
            <div class="text-xs text-ink-muted">/articles/{article.slug}</div>
          </td>
          <td class="px-4 py-2.5 text-ink-secondary">{article.category}</td>
          <td class="whitespace-nowrap px-4 py-2.5 text-xs text-ink-muted">{article.updatedDate}</td>
          <td class="whitespace-nowrap px-4 py-2.5 text-right">
            <div class="inline-flex items-center gap-2">
              <a
                href={`/admin/articles/${article.slug}`}
                class="rounded border border-border-subtle px-2.5 py-1 text-xs font-medium text-ink-secondary hover:border-brand-crimson hover:text-brand-crimson"
              >
                Edit
              </a>
              <form method="POST" action="?/delete">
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
