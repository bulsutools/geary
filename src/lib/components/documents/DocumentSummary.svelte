<script lang="ts">
  import type { DocumentFrontmatter } from '#lib/document-schema';

  import type { DocumentLocationPart } from '#lib/document-map-links';

  interface Props {
    officeLocation?: DocumentLocationPart;
    summary: NonNullable<DocumentFrontmatter['summary']>;
  }

  type SummaryIcon = 'fee' | 'time' | 'office' | 'info';

  const { summary, officeLocation }: Props = $props();

  const items = $derived.by(() => {
    const rows: Array<{ label: string; value: string; icon: SummaryIcon }> = [];
    if (summary.fee) rows.push({ label: 'Processing fee', value: summary.fee, icon: 'fee' });
    if (summary.processingTime) {
      rows.push({ label: 'Processing time', value: summary.processingTime, icon: 'time' });
    }
    if (summary.issuingOffice) {
      rows.push({ label: 'Issuing office', value: summary.issuingOffice, icon: 'office' });
    }
    if (summary.extra) {
      rows.push(...summary.extra.map((entry) => ({ ...entry, icon: 'info' as const })));
    }
    return rows;
  });
</script>

{#if items.length > 0}
  <section aria-labelledby="doc-summary-heading">
    <h2 id="doc-summary-heading" class="inline-flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5 shrink-0 text-brand-crimson">
        <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
        <path d="M14 2v4a2 2 0 0 0 2 2h4" />
        <path d="M10 9H8" />
        <path d="M16 13H8" />
        <path d="M16 17H8" />
      </svg>
      <span>Document Details</span>
    </h2>
    <div class="mt-3 rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
      <dl class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {#each items as item (item.label)}
          <div>
            <dt class="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {#if item.icon === 'fee'}
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5 shrink-0">
                  <rect x="2" y="6" width="20" height="12" rx="2" />
                  <circle cx="12" cy="12" r="2.5" />
                  <path d="M6 12h.01M18 12h.01" />
                </svg>
              {:else if item.icon === 'time'}
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5 shrink-0">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
              {:else if item.icon === 'office'}
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5 shrink-0">
                  <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-4h6v4M9 10h.01M15 10h.01M9 13h.01M15 13h.01" />
                </svg>
              {:else}
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-3.5 w-3.5 shrink-0">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 16v-4M12 8h.01" />
                </svg>
              {/if}
              <span>{item.label}</span>
            </dt>
            <dd class="mt-1 text-sm font-semibold text-ink-primary">{#if item.icon === 'office' && officeLocation?.href}<a href={officeLocation.href} class="rounded-sm text-brand-crimson hover:text-brand-crimson-hover focus-visible:outline-2 focus-visible:outline-brand-crimson">{officeLocation.text}</a>{:else if item.icon === 'office' && officeLocation}{officeLocation.text}{:else}{item.value}{/if}</dd>
          </div>
        {/each}
      </dl>
    </div>
  </section>
{/if}
