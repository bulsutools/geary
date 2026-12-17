<script lang="ts">
  import type { OfficeRecord } from '#lib/directory-schema';

  interface Props {
    records: readonly OfficeRecord[];
  }

  const { records }: Props = $props();
</script>

<ul class="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface-card md:hidden">
  {#each records as record (record.id)}
    <li id={`${record.id}-mobile`} class="px-4 py-3.5">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0 flex-1">
          <p class="text-sm font-medium leading-snug text-ink-primary">{record.name}</p>
          <p class="mt-0.5 text-xs text-ink-muted">{record.campus} · {record.location}</p>
          {#if record.emails.length > 0 || record.phone}
            <div class="mt-1.5 space-y-0.5 text-xs text-ink-secondary">
              {#each record.emails as email (email)}
                <p>
                  <a href={`mailto:${email}`} class="text-ink-primary hover:text-brand-crimson hover:underline">
                    {email}
                  </a>
                </p>
              {/each}
              {#if record.phone}
                <p class="text-ink-muted">{record.phone}</p>
              {/if}
            </div>
          {/if}
        </div>

        {#if record.links.length > 0}
          <div class="shrink-0">
            {#each record.links as link (link.url)}
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${record.name} ${link.label} page (opens in a new tab)`}
                class="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg p-1.5 text-ink-muted transition-colors hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" class="h-4 w-4 shrink-0">
                  <path d="M13.5 9H16V6h-2.5C11.57 6 10 7.57 10 9.5V11H8v3h2v7h3v-7h2.5l.5-3H13v-1.5c0-.28.22-.5.5-.5Z" />
                </svg>
              </a>
            {/each}
          </div>
        {/if}
      </div>
    </li>
  {/each}
</ul>
