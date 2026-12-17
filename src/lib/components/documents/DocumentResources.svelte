<script lang="ts">
  import type { DocumentResource } from '#lib/document-schema';

  interface Props {
    resources: readonly DocumentResource[];
  }

  const { resources }: Props = $props();

  const KIND_LABELS: Record<NonNullable<DocumentResource['kind']>, string> = {
    form: 'Form',
    portal: 'Online Portal',
    template: 'Template',
    document: 'Document',
  };
</script>

<section aria-labelledby="doc-resources-heading" class="rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
  <h2 id="doc-resources-heading" class="font-heading text-base font-bold text-ink-primary">
    Forms & Resources
  </h2>
  <ul class="mt-3 divide-y divide-border-subtle">
    {#each resources as item (item.href + item.label)}
      <li class="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
        <div class="min-w-0">
          <a
            href={item.href}
            target={item.external ? '_blank' : undefined}
            rel={item.external ? 'noopener noreferrer' : undefined}
            class="inline-flex items-baseline gap-1 text-sm font-medium text-brand-crimson hover:underline underline-offset-2"
          >
            <span>{item.label}</span>
            {#if item.external}<span aria-hidden="true">↗</span>{/if}
          </a>
          {#if item.note}
            <p class="mt-0.5 text-xs text-ink-secondary">{item.note}</p>
          {/if}
        </div>
        {#if item.kind}
          <span class="shrink-0 text-xs font-medium text-ink-muted">{KIND_LABELS[item.kind]}</span>
        {/if}
      </li>
    {/each}
  </ul>
</section>
