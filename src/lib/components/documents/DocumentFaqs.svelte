<script lang="ts">
  import type { CompiledDocumentFaq } from '#lib/documents';

  interface Props {
    faqs: readonly CompiledDocumentFaq[];
  }

  const { faqs }: Props = $props();
</script>

<section aria-labelledby="doc-faqs-heading">
  <h2 id="doc-faqs-heading" class="inline-flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5 shrink-0 text-brand-crimson">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.5a2.5 2.5 0 0 1 4.8.8c0 1.7-2.3 2-2.3 3.4" />
      <path d="M12 17h.01" />
    </svg>
    <span>Frequently Asked Questions</span>
  </h2>

  <div class="mt-3 rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
    <div class="space-y-2">
      {#each faqs as faq (faq.question)}
        <details class="group py-1">
          <summary class="flex cursor-pointer list-none items-center justify-between gap-3 py-1 text-sm font-semibold text-ink-primary hover:text-brand-crimson [&::-webkit-details-marker]:hidden">
            <span>{faq.question}</span>
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4 shrink-0 text-ink-muted transition-transform group-open:rotate-180">
              <path stroke-linecap="round" stroke-linejoin="round" d="m5 7.5 5 5 5-5" />
            </svg>
          </summary>
          <div class="geary-prose pt-1.5 pb-1 text-sm leading-relaxed text-ink-secondary [&_p]:my-1.5 [&_p]:text-sm [&_li]:text-sm [&_ul]:my-1.5 [&_table]:text-sm">
            {@html faq.answerHtml}
          </div>
        </details>
      {/each}
    </div>
  </div>
</section>
