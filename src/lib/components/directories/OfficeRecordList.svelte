<script lang="ts">
  import type { OfficeRecord } from '#lib/directory-schema';

  const { records, onDetails }: {
    records: readonly OfficeRecord[];
    onDetails: (record: OfficeRecord, event: MouseEvent) => void;
  } = $props();
</script>

<ul class="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface-card md:hidden">
  {#each records as record (record.id)}
    <li id={`${record.id}-mobile`}>
      <button type="button" aria-haspopup="dialog" onclick={(event) => onDetails(record, event)}
        class="flex w-full items-center justify-between gap-3 rounded-lg px-4 py-3.5 text-left hover:bg-surface-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-crimson"
      >
        <span>
          <span class="block text-sm font-medium text-ink-primary">{record.name}</span>
          <span class="mt-0.5 block text-xs text-ink-muted">{record.campus} · {record.location}</span>
        </span>
        <span aria-hidden="true" class="text-ink-secondary">›</span>
      </button>
    </li>
  {/each}
</ul>
