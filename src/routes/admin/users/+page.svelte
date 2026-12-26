<script lang="ts">
  import AdminSelect from '#lib/components/admin/AdminSelect.svelte';
  import { enhance } from '$app/forms';
  import { Button, Dialog } from 'bits-ui';
  import ManagementToolbar from '#lib/components/admin/ManagementToolbar.svelte';
  import ManagementTable from '#lib/components/admin/ManagementTable.svelte';
  import RowActions from '#lib/components/admin/RowActions.svelte';
  import { formatAdminDate, primaryAction, secondaryAction } from '#lib/components/admin/management-styles';
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
  let query = $state('');
  let roleFilter = $state('all');
  let statusFilter = $state('all');
  let pageIndex = $state(0);
  let provisionOpen = $state(false);
  let mode = $state<'admin' | 'editor' | 'invite-link'>('editor');
  let inviteUrl = $state('');
  let inviteEmail = $state('');
  let copied = $state(false);
  let busy = $state(false);
  let provisionError = $state('');
  let provisionTrigger: HTMLButtonElement | undefined;

  const rows = $derived([
    ...data.admins.map((admin) => ({
      key: `admin:${admin.githubLogin}`, id: admin.githubLogin, identity: `@${admin.githubLogin}`,
      role: 'Admin', status: 'Active', expiresAt: '', action: '?/deleteAdmin',
    })),
    ...data.editors.map((editor) => ({
      key: `editor:${editor.id}`, id: String(editor.id), identity: editor.email,
      role: 'Editor', status: 'Active', expiresAt: '', action: '?/deleteEditor',
    })),
    ...data.invites.map((invite) => ({
      key: `invite:${invite.id}`, id: String(invite.id), identity: invite.email,
      role: 'Editor', status: 'Pending invite', expiresAt: invite.expiresAt, action: '?/revokeInvite',
    })),
  ]);

  const visible = $derived.by(() => {
    const search = query.trim().toLowerCase();
    return rows.filter((row) =>
      (roleFilter === 'all' || row.role === roleFilter) &&
      (statusFilter === 'all' || row.status === statusFilter) &&
      [row.identity, row.role, row.status].some((value) => value.toLowerCase().includes(search)),
    ).sort((a, b) => a.identity.localeCompare(b.identity));
  });

  const filtersActive = $derived(Boolean(query.trim()) || roleFilter !== 'all' || statusFilter !== 'all');
  const firstPage = () => (pageIndex = 0);

  function clearFilters() {
    query = '';
    roleFilter = 'all';
    statusFilter = 'all';
    firstPage();
  }

  function openProvision(nextMode: 'admin' | 'editor', trigger: HTMLButtonElement) {
    mode = nextMode;
    provisionTrigger = trigger;
    provisionError = '';
    provisionOpen = true;
  }

  async function copyInviteUrl() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      copied = true;
    } catch {
      copied = false;
    }
  }
</script>

<div class="space-y-4">
  {#if form?.error && !provisionOpen}
    <p role="alert" class="rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-3 text-sm text-brand-crimson">{form.error}</p>
  {/if}

  <ManagementToolbar bind:query searchLabel="Search users" onSearch={firstPage} onReset={filtersActive ? clearFilters : undefined}>
    {#snippet actions()}
      <Button.Root type="button" class={secondaryAction} onclick={(event) => openProvision('admin', event.currentTarget)}>Add admin</Button.Root>
      <Button.Root type="button" class={primaryAction} onclick={(event) => openProvision('editor', event.currentTarget)}>Invite editor</Button.Root>
    {/snippet}
    {#snippet filters()}
      <AdminSelect bind:value={roleFilter} label="Filter by role" onChange={firstPage}
        options={{ all: 'All roles', Admin: 'Admin', Editor: 'Editor' }} />
      <AdminSelect bind:value={statusFilter} label="Filter by account status" onChange={firstPage}
        options={{ all: 'All statuses', Active: 'Active', 'Pending invite': 'Pending invite' }} />
    {/snippet}
  </ManagementToolbar>

  <ManagementTable
    label="Users"
    rows={visible}
    rowKey={(row) => row.key}
    columns={[
      { label: 'User', sortBy: (row) => row.identity },
      { label: 'Role', sortBy: (row) => row.role },
      { label: 'Status', sortBy: (row) => row.status },
      { label: 'Actions', class: 'w-20 text-right' },
    ]}
    empty="No users or pending invites yet."
    noResults={filtersActive && rows.length > 0}
    initialSortColumn={0}
    initialSortDir="asc"
    bind:pageIndex
  >
    {#snippet cells(row)}
      <td class="min-w-48 break-all font-semibold text-ink-primary">{row.identity}</td>
      <td class="whitespace-nowrap text-ink-secondary">{row.role}</td>
      <td class="min-w-32 whitespace-nowrap">
        <span class={`inline-block rounded-md px-2 py-1 text-xs font-medium ${row.status === 'Pending invite' ? 'bg-amber-500/15 text-amber-800 [.dark_&]:text-amber-200' : 'bg-emerald-500/15 text-emerald-800 [.dark_&]:text-emerald-200'}`}>{row.status}</span>
        {#if row.expiresAt}
          <p class="mt-1 whitespace-nowrap text-xs text-ink-muted" title={row.expiresAt}>Expires {formatAdminDate(row.expiresAt)}</p>
        {/if}
      </td>
      <td class="text-right">
        <RowActions
          label={row.identity}
          action={row.action}
          fields={row.role === 'Admin' ? { githubLogin: row.id } : { id: row.id }}
          actionLabel={row.status === 'Pending invite' ? 'Revoke invite' : 'Remove user'}
          confirmation={row.status === 'Pending invite' ? `Revoke the invite for ${row.identity}?` : `Remove ${row.identity}?`}
        />
      </td>
    {/snippet}
  </ManagementTable>
</div>

<Dialog.Root bind:open={provisionOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="geary-backdrop fixed inset-0 z-40 bg-black/50" />
    <Dialog.Content
      class="geary-popover fixed left-1/2 top-1/2 z-50 max-h-[85dvh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border-subtle bg-surface-card p-5 shadow-lg"
      onCloseAutoFocus={(event) => {
        if (provisionTrigger?.isConnected) {
          event.preventDefault();
          provisionTrigger.focus();
        }
      }}
    >
      <div class="flex items-center justify-between gap-3">
        <Dialog.Title class="font-heading text-lg font-bold text-ink-primary">
          {mode === 'admin' ? 'Add admin' : mode === 'editor' ? 'Invite editor' : 'One-time invite link'}
        </Dialog.Title>
        <Dialog.Close aria-label="Close" class="flex size-11 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-surface-subtle">✕</Dialog.Close>
      </div>

      {#if mode === 'invite-link'}
        <Dialog.Description class="text-sm text-ink-secondary">
          Share this link with <span class="font-medium text-ink-primary">{inviteEmail}</span>. It expires in 48 hours and can only be used once.
        </Dialog.Description>
        <div class="mt-4 flex flex-wrap items-center gap-2">
          <input type="text" readonly value={inviteUrl} aria-label="Editor invite link"
            class="h-11 min-w-32 flex-1 rounded-lg border border-border-strong bg-canvas-paper px-3 font-mono text-xs text-ink-primary" />
          <Button.Root type="button" onclick={copyInviteUrl} class={primaryAction}>{copied ? 'Copied' : 'Copy link'}</Button.Root>
        </div>
      {:else}
        <Dialog.Description class="text-sm text-ink-secondary">
          {mode === 'admin' ? 'Enter the GitHub username for the new admin.' : 'Generate a one-time link for an editor’s email address.'}
        </Dialog.Description>

        {#if provisionError}
          <p role="alert" class="mt-3 rounded-lg bg-brand-crimson-wash px-3 py-2 text-sm text-brand-crimson">{provisionError}</p>
        {/if}

        <form
          method="POST"
          action={mode === 'admin' ? '?/addAdmin' : '?/inviteEditor'}
          class="mt-4 space-y-4"
          use:enhance={() => {
            busy = true;
            provisionError = '';
            return async ({ result, update }) => {
              try {
                await update();
                if (result.type === 'failure' && result.data?.error) {
                  provisionError = String(result.data.error);
                } else if (result.type === 'success' && result.data) {
                  if ('inviteUrl' in result.data) {
                    inviteUrl = String(result.data.inviteUrl);
                    inviteEmail = String(result.data.inviteEmail ?? '');
                    copied = false;
                    mode = 'invite-link';
                    roleFilter = 'Editor';
                    statusFilter = 'Pending invite';
                  } else {
                    provisionOpen = false;
                    roleFilter = 'Admin';
                    statusFilter = 'all';
                  }
                  query = '';
                  firstPage();
                }
              } finally {
                busy = false;
              }
            };
          }}
        >
          {#if mode === 'admin'}
            <label class="block text-sm font-medium text-ink-primary">
              GitHub username
              <input name="githubLogin" required autocomplete="off" placeholder="e.g. octocat" class="mt-1 h-11 w-full rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary" />
            </label>
          {:else}
            <label class="block text-sm font-medium text-ink-primary">
              Editor email
              <input type="email" name="email" required placeholder="editor@bulsu.edu.ph" class="mt-1 h-11 w-full rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary" />
            </label>
          {/if}
          <div class="flex justify-end">
            <Button.Root type="submit" disabled={busy} class={primaryAction}>
              {busy ? 'Working…' : mode === 'admin' ? 'Add admin' : 'Generate invite link'}
            </Button.Root>
          </div>
        </form>
      {/if}
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>


