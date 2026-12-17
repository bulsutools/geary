<script lang="ts">
  import type { StudentOrgRecord } from '#lib/directory-schema';

  interface Props {
    records: readonly StudentOrgRecord[];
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
          </p>
          {#if record.acronym}
            <p class="mt-0.5 text-xs font-medium text-ink-muted">{record.acronym}</p>
          {/if}
          <p class="mt-1 text-xs text-ink-secondary">
            {#if record.scope === 'university-wide'}
              University-wide{#if record.category} · {record.category}{/if}
            {:else if record.college}
              {record.college.abbr} · {record.college.name}
            {/if}
          </p>
        </div>

        <div class="shrink-0">
          {#if record.links.length > 0}
            {#each record.links as link (link.url)}
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${record.name} ${link.label} page (opens in a new tab)`}
                class="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg p-1.5 text-ink-muted transition-colors hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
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
          {/if}
        </div>
      </div>
    </li>
  {/each}
</ul>
