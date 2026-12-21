<script lang="ts">
  import { enhance } from '$app/forms';
  import { page } from '$app/state';
  import { AlertDialog, DropdownMenu } from 'bits-ui';
  import { untrack } from 'svelte';
  import {
    contributionFilter, contributionInboxHref, contributionStatuses,
    contributionStatusLabels, contributionStatusStyles, contributionTypeLabels,
  } from '#lib/contribution-review';
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
  const status = $derived(contributionFilter(data.contribution.status));
  const filter = $derived(contributionFilter(page.url.searchParams.get('status')));
  const filterQuery = $derived(filter === 'all' ? '' : '&status=' + filter);
  let reviewStatus = $state(untrack(() => data.contribution.status));
  let saving = $state(false);
  let deleteOpen = $state(false);
  let deleting = $state(false);
  let deleteError = $state('');
  let actionsButton = $state<HTMLButtonElement | null>(null);

  $effect(() => { reviewStatus = data.contribution.status; });
</script>

<div class="min-w-0 space-y-4">
  <header class="space-y-2">
    <a href={contributionInboxHref(filter)} class="inline-flex text-sm font-medium text-ink-secondary hover:text-brand-crimson hover:underline">← Back to contributions</a>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex min-w-0 flex-wrap items-center gap-2.5">
        <h1 class="font-heading text-2xl font-bold text-ink-primary">{contributionTypeLabels[data.contribution.type] ?? data.contribution.type}</h1>
        {#if status !== 'all'}
          <span class={`rounded-full px-2.5 py-1 text-xs font-medium ${contributionStatusStyles[status]}`}>{contributionStatusLabels[status]}</span>
        {/if}
      </div>
      {#if data.canDelete}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger type="button" bind:ref={actionsButton}
            class="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-border-subtle bg-surface-card px-3 text-sm font-medium text-ink-secondary hover:border-brand-crimson hover:text-ink-primary">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" class="size-4"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
            More actions
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={5} onCloseAutoFocus={(event) => { if (deleteOpen) event.preventDefault(); }}
              class="geary-popover z-50 rounded-lg border border-border-subtle bg-surface-card p-1 shadow-lg">
              <DropdownMenu.Item onSelect={() => { deleteError = ''; deleteOpen = true; }}
                class="cursor-pointer rounded-md px-3 py-2 text-sm text-brand-crimson data-highlighted:bg-brand-crimson-wash">Delete contribution</DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      {/if}
    </div>
  </header>

  <div class="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
    <article class="min-w-0 space-y-5 rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-6">
      <div>
        <h2 class="font-heading text-base font-semibold text-ink-primary">Message</h2>
        <p class="mt-2 max-w-prose whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-primary">{data.contribution.message}</p>
      </div>
      {#if data.contribution.sourceUrl}
        <div class="border-t border-border-subtle pt-4">
          <h2 class="text-sm font-semibold text-ink-primary">Supporting link</h2>
          <a href={data.contribution.sourceUrl} target="_blank" rel="noopener noreferrer" class="mt-1 inline-block break-all text-sm text-brand-crimson underline">{data.contribution.sourceUrl}</a>
        </div>
      {/if}
    </article>

    <aside aria-label="Contribution review" class="min-w-0 space-y-4 rounded-xl border border-border-subtle bg-surface-card p-4 lg:sticky lg:top-4">
      <h2 class="font-heading text-base font-semibold text-ink-primary">Review</h2>
      <form method="POST" action={'?/updateStatus' + filterQuery} use:enhance={() => {
        saving = true;
        return async ({ update }) => {
          try { await update({ reset: false }); }
          finally { saving = false; }
        };
      }} class="grid gap-2">
        <label class="grid gap-1 text-sm font-medium text-ink-secondary">Review status
          <select name="status" bind:value={reviewStatus} class="h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary">
            {#each contributionStatuses as option (option)}
              <option value={option}>{contributionStatusLabels[option]}</option>
            {/each}
          </select>
        </label>
        <button type="submit" disabled={saving || reviewStatus === data.contribution.status}
          class="w-fit cursor-pointer rounded-lg bg-brand-crimson-solid px-3.5 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{saving ? 'Saving…' : 'Save status'}</button>
        {#if form?.error && !deleteOpen}<p role="alert" class="text-sm text-brand-crimson">{form.error}</p>{/if}
        {#if form?.saved}<p role="status" class="text-sm text-ink-secondary">Status updated.</p>{/if}
      </form>

      <dl class="space-y-3 border-t border-border-subtle pt-4 text-sm">
        <div>
          <dt class="text-xs font-medium text-ink-secondary">Submitted by</dt>
          <dd class="mt-0.5 break-words text-ink-primary">{data.contribution.name || 'Anonymous'}</dd>
        </div>
        {#if data.contribution.email}
          <div>
            <dt class="text-xs font-medium text-ink-secondary">Email</dt>
            <dd class="mt-0.5 break-all text-ink-primary">{data.contribution.email}</dd>
          </div>
        {/if}
        <div>
          <dt class="text-xs font-medium text-ink-secondary">Submitted</dt>
          <dd class="mt-0.5 text-ink-primary"><time datetime={data.contribution.createdAt}>{data.contribution.createdAt.slice(0, 16).replace('T', ' ')} UTC</time></dd>
        </div>
      </dl>
    </aside>
  </div>
</div>

{#if data.canDelete}
  <AlertDialog.Root open={deleteOpen} onOpenChange={(open) => { if (!deleting) deleteOpen = open; }}>
    <AlertDialog.Portal>
      <AlertDialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
      <AlertDialog.Content onCloseAutoFocus={(event) => { event.preventDefault(); actionsButton?.focus(); }}
        class="geary-popover fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border-subtle bg-surface-card p-5 shadow-xl">
        <AlertDialog.Title class="font-heading text-lg font-bold text-ink-primary">Delete contribution?</AlertDialog.Title>
        <AlertDialog.Description class="mt-2 text-sm text-ink-secondary">This permanently removes the contribution.</AlertDialog.Description>
        <form method="POST" action={'?/delete' + filterQuery} class="mt-4 space-y-3" use:enhance={() => {
          deleting = true;
          deleteError = '';
          return async ({ result, update }) => {
            try {
              if (result.type === 'failure') deleteError = String(result.data?.error ?? 'Could not delete this contribution.');
              else await update();
            } finally { deleting = false; }
          };
        }}>
          {#if deleteError}<p role="alert" class="text-sm text-brand-crimson">{deleteError}</p>{/if}
          <div class="flex flex-wrap justify-end gap-2">
            <AlertDialog.Cancel type="button" disabled={deleting} class="cursor-pointer rounded-lg border border-border-strong px-3 py-2 text-sm">Cancel</AlertDialog.Cancel>
            <button type="submit" disabled={deleting} class="cursor-pointer rounded-lg bg-brand-crimson-solid px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{deleting ? 'Deleting…' : 'Delete contribution'}</button>
          </div>
        </form>
      </AlertDialog.Content>
    </AlertDialog.Portal>
  </AlertDialog.Root>
{/if}
