<script lang="ts">
  import type { DocumentStep } from '#lib/document-schema';
  import type { DocumentLocationPart } from '#lib/document-map-links';

  interface Props {
    steps: readonly DocumentStep[];
    locationParts: DocumentLocationPart[][];
  }

  const { steps, locationParts }: Props = $props();
</script>

<section aria-labelledby="doc-procedure-heading">
  <h2 id="doc-procedure-heading" class="inline-flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5 shrink-0 text-brand-crimson">
      <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
    </svg>
    <span>Request Procedure</span>
  </h2>

  <ol class="mt-4 space-y-4">
    {#each steps as step, index (step.title + index)}
      <li class="relative flex gap-3.5 rounded-xl border border-border-subtle bg-surface-card p-4">
        <span
          aria-hidden="true"
          class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-crimson-wash font-heading text-xs font-bold text-brand-crimson"
        >
          {index + 1}
        </span>
        <div class="min-w-0 flex-1">
          <h3 class="text-sm font-bold text-ink-primary">{step.title}</h3>
          <p class="mt-1 text-sm leading-relaxed text-ink-secondary">{step.instructions}</p>

          {#if step.office}
            <p class="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-ink-primary">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="h-3.5 w-3.5 shrink-0 text-ink-muted"
              >
                <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              <span>{#each locationParts[index] ?? [{ text: step.office }] as part}
                {#if part.href}<a href={part.href} aria-label={part.text + ' on the Main Campus map'} class="rounded-sm text-brand-crimson hover:text-brand-crimson-hover focus-visible:outline-2 focus-visible:outline-brand-crimson">{part.text}</a>{:else}{part.text}{/if}
              {/each}</span>
            </p>
          {/if}

          {#if step.notice}
            <p
              role="note"
              class={`mt-2.5 rounded-lg border px-3 py-2 text-xs leading-relaxed text-ink-primary ${
                step.notice.tone === 'warning'
                  ? 'border-amber-500/30 bg-amber-500/10'
                  : 'border-border-subtle bg-canvas-paper'
              }`}
            >
              {step.notice.text}
            </p>
          {/if}

          {#if step.links && step.links.length > 0}
            <div class="mt-2.5 flex flex-wrap gap-3">
              {#each step.links as link (link.href + link.label)}
                <a
                  href={link.href}
                  target={link.external ? '_blank' : undefined}
                  rel={link.external ? 'noopener noreferrer' : undefined}
                  class="inline-flex items-baseline gap-1 text-xs font-semibold text-brand-crimson hover:underline underline-offset-2"
                >
                  <span>{link.label}</span>
                  {#if link.external}<span aria-hidden="true">↗</span>{/if}
                </a>
              {/each}
            </div>
          {/if}
        </div>
      </li>
    {/each}
  </ol>
</section>
