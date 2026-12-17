<script lang="ts">
  import type { ProgramSortOrder } from '#lib/directories';
  import type { ProgramRecord } from '#lib/directory-schema';

  interface Props {
    records: readonly ProgramRecord[];
    sort: ProgramSortOrder;
    onSortChange: (value: ProgramSortOrder) => void;
  }

  const { records, sort, onSortChange }: Props = $props();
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
            onclick={() => onSortChange(sort === 'name-asc' ? 'name-desc' : 'name-asc')}
            class="inline-flex cursor-pointer items-center gap-1.5 uppercase tracking-wider hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"
          >
            <span>Program</span>
            <span aria-hidden="true" class="text-[11px] {sort === 'name-asc' || sort === 'name-desc' ? 'text-brand-crimson' : 'text-ink-muted/60'}">
              {sort === 'name-desc' ? '↓' : '↑'}
            </span>
          </button>
        </th>
        <th
          scope="col"
          aria-sort={sort === 'campus-asc' ? 'ascending' : sort === 'campus-desc' ? 'descending' : 'none'}
          class="px-4 py-3"
        >
          <button
            type="button"
            onclick={() => onSortChange(sort === 'campus-asc' ? 'campus-desc' : 'campus-asc')}
            class="inline-flex cursor-pointer items-center gap-1.5 uppercase tracking-wider hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"
          >
            <span>Campus / College</span>
            <span aria-hidden="true" class="text-[11px] {sort === 'campus-asc' || sort === 'campus-desc' ? 'text-brand-crimson' : 'text-ink-muted/60'}">
              {sort === 'campus-desc' ? '↓' : '↑'}
            </span>
          </button>
        </th>
        <th
          scope="col"
          aria-sort={sort === 'exam-type-asc' ? 'ascending' : sort === 'exam-type-desc' ? 'descending' : 'none'}
          class="px-4 py-3"
        >
          <button
            type="button"
            onclick={() => onSortChange(sort === 'exam-type-asc' ? 'exam-type-desc' : 'exam-type-asc')}
            class="inline-flex cursor-pointer items-center gap-1.5 uppercase tracking-wider hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"
          >
            <span>Exam Type</span>
            <span aria-hidden="true" class="text-[11px] {sort === 'exam-type-asc' || sort === 'exam-type-desc' ? 'text-brand-crimson' : 'text-ink-muted/60'}">
              {sort === 'exam-type-desc' ? '↓' : '↑'}
            </span>
          </button>
        </th>
        <th
          scope="col"
          aria-sort={sort === 'gwa-desc' ? 'descending' : sort === 'gwa-asc' ? 'ascending' : 'none'}
          class="px-4 py-3 text-right"
        >
          <button
            type="button"
            onclick={() => onSortChange(sort === 'gwa-desc' ? 'gwa-asc' : 'gwa-desc')}
            class="inline-flex cursor-pointer items-center gap-1.5 uppercase tracking-wider hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"
          >
            <span>Min. GWA</span>
            <span aria-hidden="true" class="text-[11px] {sort === 'gwa-desc' || sort === 'gwa-asc' ? 'text-brand-crimson' : 'text-ink-muted/60'}">
              {sort === 'gwa-asc' ? '↑' : '↓'}
            </span>
          </button>
        </th>
      </tr>
    </thead>
    <tbody class="divide-y divide-border-subtle">
      {#each records as record (record.id)}
        <tr id={record.id} class="transition-colors hover:bg-surface-subtle/40">
          <td class="px-4 py-3 align-top">
            <span class="font-medium text-ink-primary">{record.name}</span>
            {#if record.isNew}
              <span class="ml-1.5 inline-flex items-center rounded bg-sky-500/15 px-1.5 py-0.5 text-[11px] font-medium text-sky-800 [.dark_&]:text-sky-300">
                New
              </span>
            {/if}
          </td>
          <td class="px-4 py-3 align-top text-xs text-ink-secondary">
            <span class="font-medium text-ink-primary">{record.campus}</span>
            {#if record.college}
              <span class="text-ink-muted"> · {record.college.abbr}</span>
            {/if}
          </td>
          <td class="whitespace-nowrap px-4 py-3 align-top">
            {#if record.examType === 'board'}
              <span class="inline-flex items-center rounded-full bg-brand-crimson-wash px-2 py-0.5 text-[11px] font-medium text-brand-crimson">
                Board
              </span>
            {:else}
              <span class="inline-flex items-center rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                Non-Board
              </span>
            {/if}
          </td>
          <td class="whitespace-nowrap px-4 py-3 text-right align-top text-xs font-medium text-ink-secondary">
            {record.minGwa}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
