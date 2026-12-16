<script lang="ts">
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
  let copied = $state(false);

  async function copyInviteUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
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

{#if form?.inviteUrl}
  <div class="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
    <p class="text-sm font-medium text-ink-primary">
      One-time invite link for <span class="font-semibold">{form.inviteEmail}</span> (expires in 48 hours):
    </p>
    <div class="mt-2 flex flex-wrap items-center gap-2">
      <input
        type="text"
        readonly
        value={form.inviteUrl}
        aria-label="Editor invite link"
        class="h-9 flex-1 min-w-[240px] rounded-lg border border-border-strong bg-canvas-paper px-3 font-mono text-xs text-ink-primary"
      />
      <button
        type="button"
        onclick={() => copyInviteUrl(form.inviteUrl!)}
        class="h-9 cursor-pointer rounded-lg bg-brand-crimson-solid px-3 text-xs font-semibold text-white hover:opacity-95"
      >
        {copied ? 'Copied' : 'Copy link'}
      </button>
    </div>
  </div>
{/if}

<section class="mt-6">
  <h2 class="font-heading text-lg font-semibold text-ink-primary">Admins (GitHub)</h2>
  <form method="POST" action="?/addAdmin" class="mt-3 flex flex-wrap items-end gap-3 rounded-xl border border-border-subtle bg-surface-card p-5">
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
              <form method="POST" action="?/deleteAdmin">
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
  <h2 class="font-heading text-lg font-semibold text-ink-primary">Editors (Invite Link)</h2>
  <form method="POST" action="?/inviteEditor" class="mt-3 flex flex-wrap items-end gap-3 rounded-xl border border-border-subtle bg-surface-card p-5">
    <label class="flex-1 min-w-[220px] text-sm">
      <span class="font-medium text-ink-primary">Editor Email</span>
      <input type="email" name="email" required placeholder="editor@bulsu.edu.ph" class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
    </label>
    <button type="submit" class="h-10 cursor-pointer rounded-lg bg-brand-crimson-solid px-4 text-sm font-semibold text-white hover:opacity-95">
      Generate Invite Link
    </button>
  </form>

  {#if data.invites.length > 0}
    <div class="mt-3 overflow-x-auto rounded-xl border border-border-subtle bg-surface-card">
      <table class="w-full text-left text-sm">
        <thead class="border-b border-border-subtle bg-surface-subtle text-xs uppercase text-ink-muted">
          <tr>
            <th class="px-4 py-2.5">Pending Invite</th>
            <th class="px-4 py-2.5">Expires</th>
            <th class="px-4 py-2.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border-subtle">
          {#each data.invites as invite (invite.id)}
            <tr>
              <td class="px-4 py-2.5 font-medium text-ink-primary">{invite.email}</td>
              <td class="px-4 py-2.5 text-xs text-ink-secondary">{invite.expiresAt.slice(0, 10)}</td>
              <td class="px-4 py-2.5 text-right">
                <form method="POST" action="?/revokeInvite">
                  <input type="hidden" name="id" value={invite.id} />
                  <button type="submit" class="cursor-pointer rounded border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:bg-brand-crimson-wash">
                    Revoke
                  </button>
                </form>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}

  <div class="mt-3 overflow-x-auto rounded-xl border border-border-subtle bg-surface-card">
    <table class="w-full text-left text-sm">
      <thead class="border-b border-border-subtle bg-surface-subtle text-xs uppercase text-ink-muted">
        <tr>
          <th class="px-4 py-2.5">Editor Email</th>
          <th class="px-4 py-2.5">Role</th>
          <th class="px-4 py-2.5 text-right">Actions</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-border-subtle">
        {#if data.editors.length === 0}
          <tr>
            <td colspan="3" class="px-4 py-4 text-center text-sm text-ink-muted">No active editors yet.</td>
          </tr>
        {:else}
          {#each data.editors as editor (editor.id)}
            <tr>
              <td class="px-4 py-2.5 font-medium text-ink-primary">{editor.email}</td>
              <td class="px-4 py-2.5 text-xs uppercase text-ink-secondary">editor</td>
              <td class="px-4 py-2.5 text-right">
                <form method="POST" action="?/deleteEditor">
                  <input type="hidden" name="id" value={editor.id} />
                  <button type="submit" class="cursor-pointer rounded border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:bg-brand-crimson-wash">
                    Remove
                  </button>
                </form>
              </td>
            </tr>
          {/each}
        {/if}
      </tbody>
    </table>
  </div>
</section>
