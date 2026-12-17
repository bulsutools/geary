<script lang="ts">
  import type { DocumentNotice } from '#lib/document-schema';

  interface Props {
    notices: readonly DocumentNotice[];
  }

  const { notices }: Props = $props();
</script>

<section aria-label="Important notices" class="space-y-3">
  {#each notices as notice (notice.text)}
    <div
      role="note"
      class={`rounded-xl border p-4 text-sm leading-relaxed text-ink-primary ${
        notice.tone === 'warning'
          ? 'border-amber-500/30 bg-amber-500/10'
          : 'border-border-subtle bg-surface-card'
      }`}
    >
      {#if notice.title}
        <p class="font-heading text-xs font-bold uppercase tracking-wider text-ink-secondary">
          {notice.title}
        </p>
      {/if}
      <p class={notice.title ? 'mt-1' : ''}>{notice.text}</p>
    </div>
  {/each}
</section>
