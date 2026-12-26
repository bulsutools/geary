<script lang="ts">
  import AdminSelect from '#lib/components/admin/AdminSelect.svelte';
  import EditCategoriesDialog from '#lib/components/admin/EditCategoriesDialog.svelte';
  import ManagementToolbar from '#lib/components/admin/ManagementToolbar.svelte';
  import ManagementTable from '#lib/components/admin/ManagementTable.svelte';
  import RowActions from '#lib/components/admin/RowActions.svelte';
  import { formatAdminDate, primaryAction, secondaryAction, recordLink } from '#lib/components/admin/management-styles';
  import { Button } from 'bits-ui';
  import { formatCategoryTitle } from '../../../data/categories';
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
  let query = $state('');
  let categoryFilter = $state('all');
  let pageIndex = $state(0);
  const filtersActive = $derived(Boolean(query.trim()) || categoryFilter !== 'all');
  const firstPage = () => (pageIndex = 0);

  function toTitleCase(value: string): string {
    return value
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  function displayCategoryTitle(slug: string, rawTitle?: string): string {
    const base = rawTitle?.trim() || formatCategoryTitle(slug);
    return toTitleCase(base) || formatCategoryTitle(slug);
  }

  const categoryTitleBySlug = $derived(
    new Map(data.categories.map((cat) => [cat.slug, displayCategoryTitle(cat.slug, cat.title)])),
  );

  function clearFilters() {
    query = '';
    categoryFilter = 'all';
    firstPage();
  }

  let categoriesModalOpen = $state(false);
  const categoriesWithCounts = $derived(
    data.categories.map((cat) => ({
      ...cat,
      count: data.articles.filter((article) => article.category === cat.slug).length,
    })),
  );

  const filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    const list = data.articles.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (!q) return true;
      const catTitle = (categoryTitleBySlug.get(a.category) ?? formatCategoryTitle(a.category)).toLowerCase();
      return (
        a.title.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        catTitle.includes(q)
      );
    });

    return [...list].sort((a, b) => a.title.localeCompare(b.title));
  });
</script>

<div class="space-y-4">
  {#if form?.error}
    <p role="alert" class="rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-3 text-sm text-brand-crimson">{form.error}</p>
  {/if}

  <ManagementToolbar bind:query searchLabel="Search student guides" onSearch={firstPage} onReset={filtersActive ? clearFilters : undefined}>
    {#snippet actions()}
      <Button.Root type="button" class={secondaryAction} onclick={() => {
        categoriesModalOpen = true;
      }}>Edit categories</Button.Root>
      <a href="/admin/articles/new" class={primaryAction}>New article</a>
    {/snippet}

    {#snippet filters()}
      <AdminSelect bind:value={categoryFilter} label="Filter by category" onChange={firstPage}
        options={{ all: 'All categories', ...Object.fromEntries(data.categories.map((cat) => [cat.slug, displayCategoryTitle(cat.slug, cat.title)])) }} />
    {/snippet}
  </ManagementToolbar>

  <ManagementTable
    label="Student guides"
    rows={filtered}
    rowKey={(article) => article.slug}
    columns={[
      { label: 'Title', sortBy: (article) => article.title },
      { label: 'Category', sortBy: (article) => categoryTitleBySlug.get(article.category) ?? formatCategoryTitle(article.category) },
      { label: 'Updated', sortBy: (article) => article.updatedDate },
      { label: 'Actions', class: 'w-20 text-right' },
    ]}
    empty="No student guides yet."
    noResults={filtersActive && data.articles.length > 0}
    initialSortColumn={0}
    initialSortDir="asc"
    bind:pageIndex
  >
    {#snippet cells(article)}
      {@const href = `/admin/articles/${article.slug}`}
      {@const categoryLabel = categoryTitleBySlug.get(article.category) ?? formatCategoryTitle(article.category)}
      <td class="min-w-64">
        <a {href} class={recordLink}>{article.title}</a>
      </td>
      <td class="text-ink-secondary">{categoryLabel}</td>
      <td class="whitespace-nowrap text-ink-secondary">
        <time datetime={article.updatedDate} title={article.updatedDate}>{formatAdminDate(article.updatedDate)}</time>
      </td>
      <td class="text-right">
        <RowActions label={article.title} editHref={href} action="?/delete" fields={{ slug: article.slug }} confirmation="Delete this student guide?" />
      </td>
    {/snippet}
  </ManagementTable>
</div>

<EditCategoriesDialog
  bind:open={categoriesModalOpen}
  categories={categoriesWithCounts}
  itemLabel="guide"
  formatTitle={displayCategoryTitle}
  error={form?.error ?? null}
/>
