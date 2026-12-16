<script lang="ts">
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
</script>

<h1 class="font-heading text-2xl font-bold text-ink-primary">Provision Users</h1>

{#if form?.error}
  <p role="alert" class="mt-4 rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-2.5 text-sm text-brand-crimson">
    {form.error}
  </p>
{/if}

<form method="POST" action="?/save" class="mt-5 flex flex-wrap items-end gap-3 rounded-xl border border-border-subtle bg-surface-card p-5">
  <label class="flex-1 min-w-[200px] text-sm">
    <span class="font-medium text-ink-primary">GitHub Username</span>
    <input name="githubLogin" required placeholder="e.g. octocat" class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
  </label>
  <label class="w-40 text-sm">
    <span class="font-medium text-ink-primary">Role</span>
    <select name="role" class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary">
      <option value="editor">Editor</option>
      <option value="admin">Admin</option>
    </select>
  </label>
  <button type="submit" class="h-10 cursor-pointer rounded-lg bg-brand-crimson-solid px-4 text-sm font-semibold text-white hover:opacity-95">
    Add / Update
  </button>
</form>

<div class="mt-5 overflow-x-auto rounded-xl border border-border-subtle bg-surface-card">
  <table class="w-full text-left text-sm">
    <thead class="border-b border-border-subtle bg-surface-subtle text-xs uppercase text-ink-muted">
      <tr>
        <th class="px-4 py-2.5">GitHub</th>
        <th class="px-4 py-2.5">Role</th>
        <th class="px-4 py-2.5 text-right">Actions</th>
      </tr>
    </thead>
    <tbody class="divide-y divide-border-subtle">
      {#each data.users as user (user.githubLogin)}
        <tr>
          <td class="px-4 py-2.5 font-medium text-ink-primary">@{user.githubLogin}</td>
          <td class="px-4 py-2.5 text-xs uppercase text-ink-secondary">{user.role}</td>
          <td class="px-4 py-2.5 text-right">
            <form method="POST" action="?/delete">
              <input type="hidden" name="githubLogin" value={user.githubLogin} />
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
