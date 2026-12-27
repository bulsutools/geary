<script lang="ts">
  import AdminSelect from '#lib/components/admin/AdminSelect.svelte';
  import { enhance } from '$app/forms';
  import { page } from '$app/state';
  import { Button, AlertDialog, DropdownMenu } from 'bits-ui';
  import { getContext, untrack } from 'svelte';
  import { workspaceHeaderActions, type RegisterWorkspaceActions } from '#lib/components/admin/workspace-header';
  import {
    contributionFilter, contributionInboxHref,
    contributionStatusLabels, contributionTypeLabels,
    parseContributionMessage,
  } from '#lib/contribution-review';
  import { useUnsavedChangesGuard } from '#lib/unsaved-changes.svelte';
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
  const filter = $derived(contributionFilter(page.url.searchParams.get('status')));
  const filterQuery = $derived(filter === 'all' ? '' : '&status=' + filter);
  let reviewStatus = $state(untrack(() => data.contribution.status));
  let saving = $state(false);
  let copyFeedback = $state('');
  let copyTimer: ReturnType<typeof setTimeout>;

  async function copyReferenceId() {
    try {
      await navigator.clipboard.writeText(data.contribution.id);
      copyFeedback = 'Reference ID copied.';
    } catch {
      copyFeedback = 'Could not copy reference ID.';
    }
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { copyFeedback = ''; }, 3000);
  }
  let deleteOpen = $state(false);
  let deleting = $state(false);
  let deleteError = $state('');
  let actionsButton = $state<HTMLButtonElement | null>(null);

  $effect(() => { reviewStatus = data.contribution.status; });

  const isDirty = $derived(reviewStatus !== data.contribution.status);
  useUnsavedChangesGuard(() => isDirty, { isBypassed: () => saving || deleting });

  const manilaFormat = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  function formatSubmittedAt(raw: string): string {
    const parsed = new Date(raw.includes('T') ? raw : raw.replace(' ', 'T') + 'Z');
    return Number.isFinite(parsed.getTime()) ? `${manilaFormat.format(parsed)} PHT` : raw;
  }

  const typeLabel = $derived(contributionTypeLabels[data.contribution.type] ?? data.contribution.type);
  const parsedMessage = $derived(parseContributionMessage(data.contribution.message));
  const source = $derived.by(() => {
    const url = URL.parse(data.contribution.sourceUrl ?? '');
    return url && ['https:', 'http:'].includes(url.protocol) ? url : null;
  });

  const registerHeader = getContext<RegisterWorkspaceActions>(workspaceHeaderActions);
  $effect(() => {
    return registerHeader(contributionHeaderActions, undefined, {
      title: typeLabel,
      backHref: contributionInboxHref(filter),
    });
  });
</script>

{#snippet contributionHeaderActions()}
  <div class="flex w-full min-w-0 flex-wrap items-center justify-end gap-2">
    <form method="POST" action={'?/updateStatus' + filterQuery} use:enhance={() => {
      saving = true;
      return async ({ update }) => {
        try { await update({ reset: false, navigate: false }); }
        finally { saving = false; }
      };
    }} class="flex min-w-0 flex-1 items-center justify-end gap-2 lg:flex-none">
      <AdminSelect name="status" label="Review status" bind:value={reviewStatus} disabled={saving} options={contributionStatusLabels}
        class="h-10 min-w-0 flex-1 cursor-pointer rounded-lg border border-border-strong bg-canvas-paper px-2 text-sm font-medium text-ink-primary lg:w-32 lg:flex-none" />
      <Button.Root type="submit" disabled={saving || !isDirty}
        class="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-brand-crimson-solid px-3 text-sm font-semibold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50">{saving ? 'Saving…' : 'Save status'}</Button.Root>
    </form>
    <DropdownMenu.Root>
      <DropdownMenu.Trigger type="button" aria-label="More actions" title="More actions" bind:ref={actionsButton}
        class="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border-subtle bg-surface-card text-sm font-medium text-ink-secondary hover:border-brand-crimson hover:text-ink-primary">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" class="size-4"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={5} onCloseAutoFocus={(event) => { if (deleteOpen) event.preventDefault(); }}
          class="geary-popover z-50 rounded-lg border border-border-subtle bg-surface-card p-1 shadow-lg">
          <DropdownMenu.Item onSelect={copyReferenceId}
            class="cursor-pointer rounded-md px-3 py-2 text-sm text-ink-primary data-highlighted:bg-surface-subtle">Copy reference ID</DropdownMenu.Item>
          {#if data.canDelete}
            <DropdownMenu.Item onSelect={() => { deleteError = ''; deleteOpen = true; }}
            class="cursor-pointer rounded-md px-3 py-2 text-sm text-brand-crimson data-highlighted:bg-brand-crimson-wash">Delete contribution</DropdownMenu.Item>
          {/if}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  </div>
{/snippet}

<div class="min-w-0 space-y-3">
  {#if form?.error && !deleteOpen}
    <p role="alert" class="text-sm text-brand-crimson">{form.error}</p>
  {:else if copyFeedback || (form?.saved && !isDirty)}
    <p role="status" class="text-sm text-ink-secondary">{copyFeedback || 'Status updated.'}</p>
  {/if}

  <article class="w-full min-w-0 rounded-xl border border-border-subtle bg-surface-card p-5 sm:p-6">
    {#if parsedMessage.title}
      <h2 class="mb-2 break-words font-heading text-lg font-bold text-ink-primary">
        {#if parsedMessage.href}
          <a href={parsedMessage.href} target="_blank" rel="noopener noreferrer" class="hover:text-brand-crimson hover:underline">
            {parsedMessage.title} <span aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span>
          </a>
        {:else}
          {parsedMessage.title}
        {/if}
      </h2>
    {/if}
    <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-secondary">
      {#if parsedMessage.improvement}
        <span class="font-medium text-ink-primary">{parsedMessage.improvement}</span>
        <span aria-hidden="true">·</span>
      {/if}
      <span class="min-w-0 break-words">{data.contribution.name || 'Anonymous'}</span>
      {#if data.contribution.email}
        <a href={'mailto:' + data.contribution.email} class="min-w-0 break-all text-brand-crimson hover:underline">{data.contribution.email}</a>
      {/if}
      <span aria-hidden="true">·</span>
      <time datetime={data.contribution.createdAt}>{formatSubmittedAt(data.contribution.createdAt)}</time>
    </div>

    <p class="mt-5 whitespace-pre-wrap break-words text-base leading-relaxed text-ink-primary">{parsedMessage.body}</p>

    {#if source}
      <div class="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-border-subtle pt-4 text-sm">
        <span class="font-medium text-ink-secondary">Supporting source</span>
        <a href={source.href} target="_blank" rel="noopener noreferrer" title={source.href}
          class="min-w-0 break-all font-medium text-brand-crimson hover:underline">
          {source.hostname} <span aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span>
        </a>
      </div>
    {/if}
  </article>
</div>

{#if data.canDelete}
  <AlertDialog.Root open={deleteOpen} onOpenChange={(open) => { if (!deleting) deleteOpen = open; }}>
    <AlertDialog.Portal>
      <AlertDialog.Overlay class="geary-backdrop fixed inset-0 z-50 bg-black/50" />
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
            <Button.Root type="submit" disabled={deleting} class="cursor-pointer rounded-lg bg-brand-crimson-solid px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{deleting ? 'Deleting…' : 'Delete contribution'}</Button.Root>
          </div>
        </form>
      </AlertDialog.Content>
    </AlertDialog.Portal>
  </AlertDialog.Root>
{/if}
