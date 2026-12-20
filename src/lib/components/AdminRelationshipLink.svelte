<script lang="ts">
  import { relationshipEditor, type Domain } from '#lib/cross-feature';
  const { domain, id, label = 'Cross-Feature Relationships' }: { domain: Domain; id: string; label?: string } = $props();
</script>

<a href={relationshipEditor({ domain, id })} class="inline-flex rounded-lg border border-border-subtle px-3 py-2 text-xs font-medium text-ink-primary hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson">
  {label}
</a>
