<script lang="ts">
  import { enhance } from '$app/forms';
  import { Dialog } from 'bits-ui';
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
  let inviteModalOpen = $state(false);
  let inviteModalUrl = $state('');
  let inviteModalEmail = $state('');
  let copied = $state(false);
  let generatingInvite = $state(false);

  const editorRows = $derived([
    ...data.invites.map((invite) => ({
      key: `invite:${invite.id}`,
      id: invite.id,
      email: invite.email,
      status: 'pending' as const,
      expiresAt: invite.expiresAt,
    })),
    ...data.editors.map((editor) => ({
      key: `editor:${editor.id}`,
      id: editor.id,
      email: editor.email,
      status: 'active' as const,
      expiresAt: '',
    })),
  ]);

  async function copyInviteUrl() {
    if (!inviteModalUrl) return;
    try {
      await navigator.clipboard.writeText(inviteModalUrl);
      copied = true;
      setTimeout(() => {
        copied = false;
      }, 2000);
    } catch {
      copied = false;
    }
  }
</script>

<h1 class="font-heading text-2xl font-bold text-ink-primary">Provision Users</h1>

{#if form?.error}
  <p role="alert" class="mt-4 rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-2.5 text-sm text-brand-crimson">
    {form.error}
  </p>
{/if}

<section class="mt-6">
  <h2 class="font-heading text-lg font-semibold text-ink-primary">Admins</h2>
  <form method="POST" action="?/addAdmin" use:enhance class="mt-3 flex flex-wrap items-end gap-3 rounded-xl border border-border-subtle bg-surface-card p-5">
    <label class="flex-1 min-w-[220px] text-sm">
      <span class="font-medium text-ink-primary">GitHub Username</span>
      <input name="githubLogin" required placeholder="e.g. octocat" class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
    </label>
    <button type="submit" class="h-10 cursor-pointer rounded-lg bg-brand-crimson-solid px-4 text-sm font-semibold text-white hover:opacity-95">
      Add Admin
    </button>
  </form>

  <div class="mt-3 overflow-x-auto rounded-xl border border-border-subtle bg-surface-card">
    <table class="w-full text-left text-sm">
      <thead class="border-b border-border-subtle bg-surface-subtle text-xs uppercase text-ink-muted">
        <tr>
          <th class="px-4 py-2.5">GitHub</th>
          <th class="px-4 py-2.5">Role</th>
          <th class="px-4 py-2.5 text-right">Actions</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-border-subtle">
        {#each data.admins as admin (admin.githubLogin)}
          <tr>
            <td class="px-4 py-2.5 font-medium text-ink-primary">@{admin.githubLogin}</td>
            <td class="px-4 py-2.5 text-xs uppercase text-ink-secondary">admin</td>
            <td class="px-4 py-2.5 text-right">
              <form method="POST" action="?/deleteAdmin" use:enhance>
                <input type="hidden" name="githubLogin" value={admin.githubLogin} />
                <button type="submit" class="cursor-pointer rounded border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:bg-brand-crimson-wash">
                  Remove
                </button>
              </form>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</section>

<section class="mt-8">
  <h2 class="font-heading text-lg font-semibold text-ink-primary">Editors</h2>
  <form
    method="POST"
    action="?/inviteEditor"
    use:enhance={() => {
      generatingInvite = true;
      return async ({ result, update }) => {
        try {
          await update();
          if (result.type === 'success' && result.data && 'inviteUrl' in result.data) {
            inviteModalUrl = String(result.data.inviteUrl);
            inviteModalEmail = String(result.data.inviteEmail ?? '');
            copied = false;
            inviteModalOpen = true;
          }
        } finally {
          generatingInvite = false;
        }
      };
    }}
    class="mt-3 flex flex-wrap items-end gap-3 rounded-xl border border-border-subtle bg-surface-card p-5"
  >
    <label class="flex-1 min-w-[220px] text-sm">
      <span class="font-medium text-ink-primary">Editor Email</span>
      <input type="email" name="email" required placeholder="editor@bulsu.edu.ph" class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
    </label>
    <button
      type="submit"
      disabled={generatingInvite}
      aria-label={generatingInvite ? 'Generating invite link' : 'Generate Invite Link'}
      class="inline-flex h-10 min-w-[152px] cursor-pointer items-center justify-center rounded-lg bg-brand-crimson-solid px-4 text-sm font-semibold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-75"
    >
      {#if generatingInvite}
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" class="h-4 w-4 animate-spin">
          <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity="0.3" stroke-width="3" />
          <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
        </svg>
      {:else}
        Generate Invite Link
      {/if}
    </button>
  </form>

  <div class="mt-3 overflow-x-auto rounded-xl border border-border-subtle bg-surface-card">
    <table class="w-full text-left text-sm">
      <thead class="border-b border-border-subtle bg-surface-subtle text-xs uppercase text-ink-muted">
        <tr>
          <th class="px-4 py-2.5">Editor Email</th>
          <th class="px-4 py-2.5">Status</th>
          <th class="px-4 py-2.5 text-right">Actions</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-border-subtle">
        {#if editorRows.length === 0}
          <tr>
            <td colspan="3" class="px-4 py-4 text-center text-sm text-ink-muted">No editors or pending invites yet.</td>
          </tr>
        {:else}
          {#each editorRows as row (row.key)}
            <tr>
              <td class="px-4 py-2.5 font-medium text-ink-primary">{row.email}</td>
              <td class="px-4 py-2.5">
                {#if row.status === 'pending'}
                  <span class="inline-flex rounded bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                    Pending
                  </span>
                  <span class="ml-1.5 text-xs text-ink-muted">expires {row.expiresAt.slice(0, 10)}</span>
                {:else}
                  <span class="inline-flex rounded bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    Active
                  </span>
                {/if}
              </td>
              <td class="px-4 py-2.5 text-right">
                {#if row.status === 'pending'}
                  <form method="POST" action="?/revokeInvite" use:enhance>
                    <input type="hidden" name="id" value={row.id} />
                    <button type="submit" class="cursor-pointer rounded border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:bg-brand-crimson-wash">
                      Revoke
                    </button>
                  </form>
                {:else}
                  <form method="POST" action="?/deleteEditor" use:enhance>
                    <input type="hidden" name="id" value={row.id} />
                    <button type="submit" class="cursor-pointer rounded border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:bg-brand-crimson-wash">
                      Remove
                    </button>
                  </form>
                {/if}
              </td>
            </tr>
          {/each}
        {/if}
      </tbody>
    </table>
  </div>
</section>

<Dialog.Root bind:open={inviteModalOpen}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
    <Dialog.Content class="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border-subtle bg-surface-card p-6 text-ink-primary shadow-2xl">
      <div class="flex items-center justify-between gap-3">
        <Dialog.Title class="font-heading text-lg font-bold text-ink-primary">
          One-Time Invite Link
        </Dialog.Title>
        <Dialog.Close type="button" aria-label="Close" class="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink-primary">
          ✕
        </Dialog.Close>
      </div>
      <p class="mt-2 text-sm text-ink-secondary">
        Share this link with <span class="font-medium text-ink-primary">{inviteModalEmail}</span>. It expires in 48 hours and can only be used once.
      </p>
      <div class="mt-4 flex items-center gap-2">
        <input
          type="text"
          readonly
          value={inviteModalUrl}
          aria-label="Editor invite link"
          class="h-10 flex-1 min-w-0 rounded-lg border border-border-strong bg-canvas-paper px-3 font-mono text-xs text-ink-primary"
        />
        <button
          type="button"
          onclick={copyInviteUrl}
          aria-label={copied ? 'Copied invite link' : 'Copy invite link'}
          title={copied ? 'Copied' : 'Copy link'}
          class="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-brand-crimson-solid text-white hover:opacity-95"
        >
          {#if copied}
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4">
              <path stroke-linecap="round" stroke-linejoin="round" d="m4.5 10.5 3.5 3.5 7.5-8" />
            </svg>
          {:else}
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" class="h-4 w-4">
              <rect x="7" y="7" width="9" height="10" rx="1.5" />
              <path d="M13 7V4.5A1.5 1.5 0 0 0 11.5 3h-6A1.5 1.5 0 0 0 4 4.5v8A1.5 1.5 0 0 0 5.5 14H7" />
            </svg>
          {/if}
        </button>
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
