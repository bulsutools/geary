<script lang="ts">
  import { Accordion } from 'bits-ui';
  import type { DocumentRequirementGroup } from '#lib/document-schema';
  import { formatRequirementsForCopy } from '#lib/documents';

  interface Props {
    documentName: string;
    groups: readonly DocumentRequirementGroup[];
  }

  const { documentName, groups }: Props = $props();
  let copied = $state(false);
  let resetTimer: number | undefined;

  function defaultOpenGroups(requirementGroups: readonly DocumentRequirementGroup[]) {
    return requirementGroups.flatMap((group, index) =>
      group.group && (index === 0 || group.group.toLowerCase().includes('base')) ? ['requirement-' + index] : [],
    );
  }

  let userOpenGroups = $state<string[] | null>(null);
  const openGroups = $derived(userOpenGroups ?? defaultOpenGroups(groups));

  async function copyRequirements() {
    const text = formatRequirementsForCopy({ name: documentName, requirements: [...groups] });
    let ok = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      document.body.removeChild(ta);
    }
    if (!ok) return;
    copied = true;
    window.clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => {
      copied = false;
    }, 1800);
  }

  $effect(() => () => window.clearTimeout(resetTimer));
</script>

{#snippet requirementList(group: DocumentRequirementGroup)}
  {#if group.note}
    <p class="mb-2 text-xs text-ink-muted">{group.note}</p>
  {/if}
  <ul class="space-y-2">
    {#each group.items as item (item.label)}
      <li class="flex items-start gap-2.5 text-sm text-ink-primary">
        <span aria-hidden="true" class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-crimson"></span>
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            {#if item.quantity}
              <span class="shrink-0 rounded bg-surface-subtle px-1.5 py-0.5 text-xs font-medium text-ink-secondary">
                {item.quantity}
              </span>
            {/if}
            <p class="break-words font-medium">{item.label}</p>
          </div>
          {#if item.note}
            <p class="mt-1 text-xs text-ink-secondary">{item.note}</p>
          {/if}
        </div>
      </li>
    {/each}
  </ul>
{/snippet}

<section aria-labelledby="doc-requirements-heading">
  <div class="flex items-center justify-between gap-3">
    <h2 id="doc-requirements-heading" class="inline-flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5 shrink-0 text-brand-crimson">
        <rect x="8" y="2" width="8" height="4" rx="1" />
        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
        <path d="m9 14 2 2 4-4" />
      </svg>
      <span>Requirements</span>
    </h2>
    <button
      type="button"
      aria-label={copied ? 'Copied requirements' : 'Copy requirements'}
      title={copied ? 'Copied' : 'Copy requirements'}
      onclick={() => void copyRequirements()}
      class={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-surface-subtle hover:text-brand-crimson focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-crimson ${
        copied ? 'text-brand-crimson' : 'text-ink-secondary'
      }`}
    >
      {#if copied}
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4 shrink-0">
          <path stroke-linecap="round" stroke-linejoin="round" d="m4.5 10.5 3.5 3.5 7.5-8" />
        </svg>
      {:else}
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" class="h-4 w-4 shrink-0">
          <rect x="6" y="6" width="10" height="11" rx="1.5" />
          <path d="M4 13V4.5A1.5 1.5 0 0 1 5.5 3H13" />
        </svg>
      {/if}
    </button>
  </div>

  <div class="mt-3 rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
    <Accordion.Root
      type="multiple"
      value={openGroups}
      onValueChange={(next) => {
        userOpenGroups = next;
      }}
      class="divide-y divide-border-subtle"
    >
      {#each groups as group, index (group.group ?? index)}
        {#if group.group}
          <Accordion.Item value={'requirement-' + index} class="group py-2.5 first:pt-0 last:pb-0">
            <Accordion.Header level={3}>
              <Accordion.Trigger class="flex w-full cursor-pointer items-center justify-between gap-3 py-1 text-left text-xs font-semibold uppercase tracking-wider text-ink-secondary hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson">
                <span>{group.group}</span>
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4 shrink-0 text-ink-muted transition-transform group-data-[state=open]:rotate-180">
                  <path stroke-linecap="round" stroke-linejoin="round" d="m5 7.5 5 5 5-5" />
                </svg>
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Content class="geary-accordion">
              <div class="pt-2 pb-1">
                {@render requirementList(group)}
              </div>
            </Accordion.Content>
          </Accordion.Item>
        {:else}
          <div class="py-1">
            {@render requirementList(group)}
          </div>
        {/if}
      {/each}
    </Accordion.Root>
  </div>
</section>
