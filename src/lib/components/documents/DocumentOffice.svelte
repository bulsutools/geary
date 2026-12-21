<script lang="ts">
  import type { DocumentIssuingOffice } from '#lib/document-schema';
  import type { DocumentLocationPart } from '#lib/document-map-links';

  interface Props {
    office: DocumentIssuingOffice;
    locationParts: DocumentLocationPart[];
  }

  const { office, locationParts }: Props = $props();
</script>

<section aria-labelledby="doc-office-heading">
  <h2 id="doc-office-heading" class="inline-flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5 shrink-0 text-brand-crimson">
      <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-4h6v4M9 10h.01M15 10h.01M9 13h.01M15 13h.01" />
    </svg>
    <span>Issuing Office</span>
  </h2>

  <div class="mt-3 rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
    <p class="font-heading text-base font-bold text-ink-primary">
      {#each locationParts as part}
        {#if part.href}<a href={part.href} aria-label={part.text + ' on the Main Campus map'} class="rounded-sm text-brand-crimson hover:text-brand-crimson-hover focus-visible:outline-2 focus-visible:outline-brand-crimson">{part.text}</a>{:else}{part.text}{/if}
      {/each}
    </p>

    {#if office.campus}
      <p class="mt-1 text-xs font-medium text-ink-secondary">{office.campus}</p>
    {/if}

    {#if office.location || office.hours || office.contact}
      <dl class="mt-3 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
        {#if office.location}
          <div>
            <dt class="font-medium text-ink-muted">Location</dt>
            <dd class="mt-0.5 text-ink-primary">{office.location}</dd>
          </div>
        {/if}
        {#if office.hours}
          <div>
            <dt class="font-medium text-ink-muted">Office hours</dt>
            <dd class="mt-0.5 text-ink-primary">{office.hours}</dd>
          </div>
        {/if}
        {#if office.contact}
          <div>
            <dt class="font-medium text-ink-muted">Contact</dt>
            <dd class="mt-0.5 text-ink-primary">{office.contact}</dd>
          </div>
        {/if}
      </dl>
    {/if}
  </div>
</section>
