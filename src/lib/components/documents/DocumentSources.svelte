<script lang="ts">
  import type { ArticleSource } from '#lib/articles';

  interface Props {
    sources: readonly ArticleSource[];
  }

  const { sources }: Props = $props();
</script>

{#if sources.length > 0}
  <section aria-labelledby="doc-sources-heading">
    <h2 id="doc-sources-heading" class="inline-flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5 shrink-0 text-brand-crimson">
        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
      </svg>
      <span>Sources</span>
    </h2>

    <div class="mt-3 rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
      <ul class="space-y-1.5">
        {#each sources as item (item.label + (item.url ?? ''))}
          <li>
            {#if item.url}
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-baseline gap-1.5 text-sm font-medium text-brand-crimson hover:text-brand-crimson-hover hover:underline underline-offset-2 transition-colors"
              >
                <span>{item.label}</span>
                <span aria-hidden="true">↗</span>
              </a>
            {:else}
              <p class="text-sm font-medium text-ink-primary">{item.label}</p>
            {/if}
          </li>
        {/each}
      </ul>
    </div>
  </section>
{/if}
