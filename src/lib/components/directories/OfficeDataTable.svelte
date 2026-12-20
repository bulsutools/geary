<script lang="ts">
  import type { OfficeSortOrder } from '#lib/directories';
  import type { OfficeRecord } from '#lib/directory-schema';

  interface Props {
    records: readonly OfficeRecord[];
    onDetails: (record: OfficeRecord, event: MouseEvent) => void;
    sort: OfficeSortOrder;
    onSortChange: (value: OfficeSortOrder) => void;
  }

  const { onDetails, records, sort, onSortChange }: Props = $props();
  let copiedValue = $state<string | null>(null);

  async function copyText(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      copiedValue = value;
      setTimeout(() => {
        if (copiedValue === value) copiedValue = null;
      }, 1500);
    } catch {
      // Clipboard API may be blocked in non-secure contexts
    }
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
            onclick={() => onSortChange(sort === 'name-asc' ? 'name-desc' : 'name-asc')}
            class="inline-flex cursor-pointer items-center gap-1.5 uppercase tracking-wider hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson"
          >
            <span>Office</span>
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
            <span>Campus</span>
            <span aria-hidden="true" class="text-[11px] {sort === 'campus-asc' || sort === 'campus-desc' ? 'text-brand-crimson' : 'text-ink-muted/60'}">
              {sort === 'campus-desc' ? '↓' : '↑'}
            </span>
          </button>
        </th>
        <th scope="col" class="px-4 py-3">Contact</th>
        <th
          scope="col"
          aria-sort={sort === 'links-desc' ? 'descending' : sort === 'links-asc' ? 'ascending' : 'none'}
          class="px-4 py-3 text-right"
        >
          <button
            type="button"
            onclick={() => onSortChange(sort === 'links-desc' ? 'links-asc' : 'links-desc')}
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
        <tr id={record.id} class="relative transition-colors hover:bg-surface-subtle/40 [&_a]:relative [&_a]:z-10 [&_button:not([aria-haspopup])]:relative [&_button:not([aria-haspopup])]:z-10">
          <td class="px-4 py-3 align-top">
            <button type="button" aria-haspopup="dialog" onclick={(event) => onDetails(record, event)}
              class="block text-left font-medium text-ink-primary after:absolute after:inset-0 after:cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-crimson"
            >{record.name}<span aria-hidden="true" class="ml-2 text-ink-secondary">›</span></button>
            <span class="mt-0.5 block text-xs text-ink-muted">{record.location}</span>
          </td>
          <td class="whitespace-nowrap px-4 py-3 align-top text-xs font-medium text-ink-secondary">
            {record.campus}
          </td>
          <td class="px-4 py-3 align-top text-xs text-ink-secondary">
            <div class="space-y-1">
              {#each record.emails as email (email)}
                <div class="flex items-center gap-1.5">
                  <a href={`mailto:${email}`} class="text-ink-primary hover:text-brand-crimson hover:underline">
                    {email}
                  </a>
                  <button
                    type="button"
                    aria-label={`Copy ${email}`}
                    title={copiedValue === email ? 'Copied' : 'Copy email'}
                    onclick={() => void copyText(email)}
                    class="inline-flex cursor-pointer items-center rounded p-0.5 text-ink-muted transition-colors hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
                  >
                    {#if copiedValue === email}
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-3.5 w-3.5 text-emerald-600 [.dark_&]:text-emerald-400">
                        <path stroke-linecap="round" stroke-linejoin="round" d="m5 13 4 4L19 7" />
                      </svg>
                    {:else}
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-3.5 w-3.5">
                        <rect x="9" y="9" width="13" height="13" rx="2" />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </svg>
                    {/if}
                  </button>
                </div>
              {/each}
              {#if record.phone}
                <div class="flex items-center gap-1.5 text-ink-muted">
                  <span>{record.phone}</span>
                  <button
                    type="button"
                    aria-label={`Copy ${record.phone}`}
                    title={copiedValue === record.phone ? 'Copied' : 'Copy phone number'}
                    onclick={() => void copyText(record.phone!)}
                    class="inline-flex cursor-pointer items-center rounded p-0.5 text-ink-muted transition-colors hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
                  >
                    {#if copiedValue === record.phone}
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-3.5 w-3.5 text-emerald-600 [.dark_&]:text-emerald-400">
                        <path stroke-linecap="round" stroke-linejoin="round" d="m5 13 4 4L19 7" />
                      </svg>
                    {:else}
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="h-3.5 w-3.5">
                        <rect x="9" y="9" width="13" height="13" rx="2" />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </svg>
                    {/if}
                  </button>
                </div>
              {/if}
            </div>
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
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" class="h-4 w-4 shrink-0">
                      <path d="M13.5 9H16V6h-2.5C11.57 6 10 7.57 10 9.5V11H8v3h2v7h3v-7h2.5l.5-3H13v-1.5c0-.28.22-.5.5-.5Z" />
                    </svg>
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
