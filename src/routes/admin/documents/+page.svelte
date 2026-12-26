<script lang="ts">
  import AdminSelect from '#lib/components/admin/AdminSelect.svelte';
  import EditCategoriesDialog from '#lib/components/admin/EditCategoriesDialog.svelte';
  import { Button } from 'bits-ui';
  import ManagementToolbar from '#lib/components/admin/ManagementToolbar.svelte';
  import ManagementTable from '#lib/components/admin/ManagementTable.svelte';
  import RowActions from '#lib/components/admin/RowActions.svelte';
  import { formatAdminDate, primaryAction, secondaryAction, recordLink } from '#lib/components/admin/management-styles';
  import type { ActionData, PageData } from './$types';

  const { data, form }: { data: PageData; form: ActionData } = $props();
  let query = $state('');
  let categoryFilter = $state('all');

  let pageIndex = $state(0);
  const filtersActive = $derived(Boolean(query.trim()) || categoryFilter !== 'all');
  const firstPage = () => (pageIndex = 0);

  let categoriesModalOpen = $state(false);
  const categoriesWithCounts = $derived(
    data.categories.map((cat) => ({
      ...cat,
      count: data.documents.filter((doc) => doc.category === cat.slug).length,
    })),
  );

  function clearFilters() {
    query = '';
    categoryFilter = 'all';
    firstPage();
  }

  const filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    const list = data.documents.filter((doc) => {
      if (categoryFilter !== 'all' && doc.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        doc.name.toLowerCase().includes(q) ||
        doc.slug.toLowerCase().includes(q) ||
        doc.categoryTitle.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  });
</script>

<div class="space-y-4">
  {#if form?.error}
    <p role="alert" class="rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-3 text-sm text-brand-crimson">{form.error}</p>
  {/if}

  <ManagementToolbar bind:query searchLabel="Search documents" onSearch={firstPage} onReset={filtersActive ? clearFilters : undefined}>
    {#snippet actions()}
      <Button.Root type="button" class={secondaryAction} onclick={() => {
        categoriesModalOpen = true;
      }}>Edit categories</Button.Root>
      <a href="/admin/documents/new" class={primaryAction}>New document</a>
    {/snippet}
    {#snippet filters()}
      <AdminSelect bind:value={categoryFilter} label="Filter by category" onChange={firstPage}
        options={{ all: 'All categories', ...Object.fromEntries(data.categories.map((cat) => [cat.slug, cat.title])) }} />
    {/snippet}
  </ManagementToolbar>

  <ManagementTable
    label="Documents"
    rows={filtered}
    rowKey={(doc) => doc.slug}
    columns={[
      { label: 'Document', sortBy: (doc) => doc.name },
      { label: 'Category', sortBy: (doc) => doc.categoryTitle },
      { label: 'Fee', sortBy: (doc) => doc.fee },
      { label: 'Processing time', sortBy: (doc) => doc.processingTime },
      { label: 'Updated', sortBy: (doc) => doc.updatedDate },
      { label: 'Actions', class: 'w-20 text-right' },
    ]}
    empty="No documents yet."
    noResults={filtersActive && data.documents.length > 0}
    initialSortColumn={0}
    initialSortDir="asc"
    bind:pageIndex
  >
    {#snippet cells(doc)}
      {@const href = `/admin/documents/${doc.slug}`}
      <td class="min-w-56">
        <a {href} class={recordLink}>{doc.name}</a>
      </td>
      <td class="text-ink-secondary">{doc.categoryTitle}</td>
      <td class="whitespace-nowrap text-xs text-ink-secondary">{doc.fee || '—'}</td>
      <td class="whitespace-nowrap text-xs text-ink-secondary">{doc.processingTime || '—'}</td>
      <td class="whitespace-nowrap text-ink-secondary">
        <time datetime={doc.updatedDate} title={doc.updatedDate}>{formatAdminDate(doc.updatedDate)}</time>
      </td>
      <td class="text-right">
        <RowActions label={doc.name} editHref={href} action="?/delete" fields={{ slug: doc.slug }} confirmation="Delete this document?" />
      </td>
    {/snippet}
  </ManagementTable>
</div>

<EditCategoriesDialog
  bind:open={categoriesModalOpen}
  categories={categoriesWithCounts}
  itemLabel="document"
  error={form?.error ?? null}
/>
