<script lang="ts">
  import { destinationIcons } from '#lib/resource-icons';
  import { domainLabels } from '#lib/geary-resources';
  import type { ResourceAction } from '#lib/resource-links';

  const { action, detail, applicability, preview = false }: {
    action: ResourceAction;
    detail?: string;
    applicability?: string;
    preview?: boolean;
  } = $props();
</script>

<a href={action.href} target={preview ? '_blank' : undefined} rel={preview ? 'noopener noreferrer' : undefined}
  class="guide-resource-card flex min-w-0 items-start gap-3 rounded-xl border border-border-subtle bg-surface-card p-4 text-ink-primary transition-colors hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson sm:p-5">
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="mt-0.5 size-4 shrink-0 text-brand-crimson">
    <path d={destinationIcons[action.destination]} />
  </svg>
  <span class="min-w-0 break-words">
    <span class="block text-sm font-semibold">{action.label}</span>
    <span class="mt-1 block text-xs text-ink-secondary">{detail || domainLabels[action.destination]}</span>
    {#if applicability}<span class="mt-1 block text-xs text-ink-secondary">{applicability}</span>{/if}
  </span>
</a>
