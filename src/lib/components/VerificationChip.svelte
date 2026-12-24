<script lang="ts">
  import type { PublicVerificationChip } from '#lib/freshness';

  const { chip }: { chip: PublicVerificationChip } = $props();

  const tone = $derived(
    chip.kind === 'verified'
      ? 'bg-status-verified-wash text-status-verified'
      : chip.kind === 'pending'
        ? 'bg-brand-gold-wash text-brand-gold-ink'
        : 'bg-brand-crimson-wash text-brand-crimson',
  );
</script>

<span class={`inline-flex min-w-0 max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium [overflow-wrap:anywhere] ${tone}`}>
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-3 w-3 shrink-0">
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
    <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
  </svg>
  {chip.label}
</span>
