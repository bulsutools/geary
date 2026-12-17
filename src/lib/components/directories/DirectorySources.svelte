<script lang="ts">
  import type { DirectorySource } from '#lib/directory-schema';

  interface Props {
    sources: readonly DirectorySource[];
    formattedDate: string;
  }

  const { sources, formattedDate }: Props = $props();
</script>

<section aria-labelledby="directory-sources-heading">
  <h2 id="directory-sources-heading" class="inline-flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5 shrink-0 text-brand-crimson">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
    <span>Sources</span>
  </h2>

  <div class="mt-3 rounded-xl border border-border-subtle bg-surface-card px-5 py-4 text-xs text-ink-secondary">
    <ul class="space-y-1.5">
      {#each sources as source (source.label)}
        <li>
          {#if source.url}
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              class="font-medium text-brand-crimson hover:underline"
            >
              {source.label}
            </a>
          {:else}
            <span class="font-medium text-ink-primary">{source.label}</span>
          {/if}
        </li>
      {/each}
    </ul>
    <p class="mt-3 text-ink-muted">
      Collection verified against official listings on {formattedDate}. Individual organization pages and links may change independently.
      <a href="/contribute" class="font-medium text-brand-crimson hover:underline">Suggest an update</a>.
    </p>
  </div>
</section>
