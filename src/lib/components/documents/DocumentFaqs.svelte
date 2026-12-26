<script lang="ts">
  import { Dialog } from 'bits-ui';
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
        <Dialog.Root>
          <Dialog.Trigger class="flex w-full cursor-pointer items-center justify-between gap-3 rounded-md py-2 text-left text-sm font-semibold text-ink-primary transition-colors hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson">
            <span>{faq.question}</span>
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="size-4 shrink-0 text-ink-muted">
              <path stroke-linecap="round" stroke-linejoin="round" d="m7.5 5 5 5-5 5" />
            </svg>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay class="geary-backdrop fixed inset-0 z-50 bg-black/50" />
            <Dialog.Content aria-describedby={undefined} class="geary-popover fixed left-1/2 top-1/2 z-50 max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border border-border-subtle bg-surface-card p-5 text-ink-primary shadow-xl sm:p-6">
              <div class="flex items-start justify-between gap-3">
                <Dialog.Title class="min-w-0 break-words font-heading text-lg font-bold">{faq.question}</Dialog.Title>
                <Dialog.Close class="shrink-0 cursor-pointer rounded-lg px-3 py-2 text-sm text-ink-secondary hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson">Close</Dialog.Close>
              </div>
              <div class="geary-prose mt-3 text-sm leading-relaxed text-ink-secondary [&_p]:my-1.5 [&_p]:text-sm [&_li]:text-sm [&_ul]:my-1.5 [&_table]:text-sm">
                {@html faq.answerHtml}
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      {/each}
    </div>
  </div>
</section>
