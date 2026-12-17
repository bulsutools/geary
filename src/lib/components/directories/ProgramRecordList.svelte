<script lang="ts">
  import type { ProgramRecord } from '#lib/directory-schema';

  interface Props {
    records: readonly ProgramRecord[];
  }

  const { records }: Props = $props();
</script>

<ul class="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface-card md:hidden">
  {#each records as record (record.id)}
    <li id={`${record.id}-mobile`} class="px-4 py-3.5">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0 flex-1">
          <p class="text-sm font-medium leading-snug text-ink-primary">
            {record.name}
            {#if record.isNew}
              <span class="ml-1 inline-flex items-center rounded bg-sky-500/15 px-1.5 py-0.5 text-[11px] font-medium text-sky-800 [.dark_&]:text-sky-300">
                New
              </span>
            {/if}
          </p>
          <p class="mt-1 text-xs text-ink-secondary">
            {record.campus}{#if record.college} · {record.college.abbr}{/if}
          </p>
        </div>

        <div class="flex shrink-0 flex-col items-end gap-1">
          {#if record.examType === 'board'}
            <span class="inline-flex items-center rounded-full bg-brand-crimson-wash px-2 py-0.5 text-[11px] font-medium text-brand-crimson">
              Board
            </span>
          {:else}
            <span class="inline-flex items-center rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
              Non-Board
            </span>
          {/if}
          <span class="text-xs font-medium text-ink-muted">{record.minGwa}</span>
        </div>
      </div>
    </li>
  {/each}
</ul>
