<script lang="ts">
  import type { OrgSortOrder } from '#lib/directories';
  import type { StudentOrgRecord } from '#lib/directory-schema';

  interface Props {
    records: readonly StudentOrgRecord[];
    sort: OrgSortOrder;
    onSortChange: (value: OrgSortOrder) => void;
  }

  const { records, sort, onSortChange }: Props = $props();

  function toggleNameSort() {
    onSortChange(sort === 'name-asc' ? 'name-desc' : 'name-asc');
  }

  function toggleGroupSort() {
    onSortChange(sort === 'college' ? 'scope' : 'college');
  }

  function toggleLinksSort() {
    onSortChange(sort === 'links-desc' ? 'links-asc' : 'links-desc');
  }
</script>

<div class="hidden overflow-hidden rounded-xl border border-border-subtle bg-surface-card md:block">
  <table class="w-full border-collapse text-left text-sm">
    <thead>
      <tr class="border-b border-border-subtle bg-surface-subtle/60 text-xs font-semibold uppercase tracking-wider text-ink-muted">
        <th
          scope="col"
          aria-sort={sort === 'name-asc' ? 'ascending' : sort === 'name-desc' ? 'descending' : 'none'}
          class="px-4 py-3"
        >
          <button
            type="button"
            onclick={toggleNameSort}
            class="inline-flex cursor-pointer items-center gap-1.5 uppercase tracking-wider hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"
          >
            <span>Organization</span>
            <span aria-hidden="true" class="text-[11px] {sort === 'name-asc' || sort === 'name-desc' ? 'text-brand-crimson' : 'text-ink-muted/60'}">
              {sort === 'name-desc' ? '↓' : '↑'}
            </span>
          </button>
        </th>
        <th
          scope="col"
          aria-sort={sort === 'college' || sort === 'scope' ? 'ascending' : 'none'}
          class="px-4 py-3"
        >
          <button
            type="button"
            onclick={toggleGroupSort}
            class="inline-flex cursor-pointer items-center gap-1.5 uppercase tracking-wider hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"
          >
            <span>Category / College</span>
            <span aria-hidden="true" class="text-[11px] {sort === 'college' || sort === 'scope' ? 'text-brand-crimson' : 'text-ink-muted/60'}">
              {sort === 'scope' ? '↓' : '↑'}
            </span>
          </button>
        </th>
        <th
          scope="col"
          aria-sort={sort === 'links-desc' ? 'descending' : sort === 'links-asc' ? 'ascending' : 'none'}
          class="px-4 py-3 text-right"
        >
          <button
            type="button"
            onclick={toggleLinksSort}
            class="inline-flex cursor-pointer items-center gap-1.5 uppercase tracking-wider hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"
          >
            <span>Links</span>
            <span aria-hidden="true" class="text-[11px] {sort === 'links-desc' || sort === 'links-asc' ? 'text-brand-crimson' : 'text-ink-muted/60'}">
              {sort === 'links-asc' ? '↑' : '↓'}
            </span>
          </button>
        </th>
      </tr>
    </thead>
    <tbody class="divide-y divide-border-subtle">
      {#each records as record (record.id)}
        <tr id={record.id} class="transition-colors hover:bg-surface-subtle/40">
          <td class="px-4 py-3 align-top">
            <span class="block font-medium text-ink-primary">{record.name}</span>
            {#if record.acronym}
              <span class="mt-0.5 block text-xs font-medium text-ink-muted">{record.acronym}</span>
            {/if}
          </td>
          <td class="px-4 py-3 align-top text-xs text-ink-secondary">
            {#if record.scope === 'university-wide'}
              <span>University-wide</span>
              {#if record.category}
                <span class="text-ink-muted"> · {record.category}</span>
              {/if}
            {:else if record.college}
              <span class="font-medium text-ink-primary">{record.college.abbr}</span>
              <span class="text-ink-muted"> · {record.college.name}</span>
            {/if}
          </td>
          <td class="whitespace-nowrap px-4 py-3 text-right align-top">
            {#if record.links.length > 0}
              <div class="inline-flex flex-wrap justify-end gap-1.5">
                {#each record.links as link (link.url)}
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${record.name} ${link.label} page (opens in a new tab)`}
                    class="inline-flex items-center justify-center rounded-lg p-1.5 text-ink-muted transition-colors hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
                  >
                    {#if link.kind === 'facebook'}
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" class="h-4 w-4 shrink-0">
                        <path d="M13.5 9H16V6h-2.5C11.57 6 10 7.57 10 9.5V11H8v3h2v7h3v-7h2.5l.5-3H13v-1.5c0-.28.22-.5.5-.5Z" />
                      </svg>
                    {:else}
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-4 w-4 shrink-0">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M14 5h5v5m0-5L10 14M19 14v5H5V5h5" />
                      </svg>
                    {/if}
                  </a>
                {/each}
              </div>
            {/if}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
