<script lang="ts">
  import type { Snippet } from 'svelte';
  const { title, description, action, children }: {
    title: string;
    description?: string;
    action?: Snippet;
    children: Snippet;
  } = $props();
</script>

<section class="min-w-0 rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
  <div class="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
    <div>
      <h2 class="font-heading text-base font-bold text-ink-primary">{title}</h2>
      {#if description}
        <p class="mt-1 text-sm text-ink-secondary">{description}</p>
      {/if}
    </div>
    {@render action?.()}
  </div>
  {@render children()}
</section>
