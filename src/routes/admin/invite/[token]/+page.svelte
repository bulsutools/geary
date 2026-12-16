<script lang="ts">
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
</script>

<div class="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
  <div class="rounded-2xl border border-border-subtle bg-surface-card p-6 sm:p-8">
    <h1 class="font-heading text-2xl font-bold text-ink-primary">Editor Invite</h1>

    {#if !data.valid}
      <p role="alert" class="mt-4 rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-3.5 py-2.5 text-sm text-brand-crimson">
        This invite link is invalid, expired, or has already been used.
      </p>
      <a href="/admin/login" class="mt-4 inline-block text-sm font-medium text-brand-crimson hover:underline">
        Go to Admin Sign In
      </a>
    {:else}
      <p class="mt-2 text-sm text-ink-secondary">
        Set a password for <span class="font-medium text-ink-primary">{data.email}</span> to activate your Geary editor account.
      </p>

      {#if form?.error}
        <p role="alert" class="mt-4 rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-3.5 py-2.5 text-sm text-brand-crimson">
          {form.error}
        </p>
      {/if}

      <form method="POST" class="mt-5 space-y-4">
        <label class="block text-sm">
          <span class="font-medium text-ink-primary">Password (min 12 characters)</span>
          <input
            type="password"
            name="password"
            required
            minlength="12"
            autocomplete="new-password"
            class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
          />
        </label>
        <label class="block text-sm">
          <span class="font-medium text-ink-primary">Confirm Password</span>
          <input
            type="password"
            name="confirmPassword"
            required
            minlength="12"
            autocomplete="new-password"
            class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
          />
        </label>
        <button
          type="submit"
          class="flex h-11 w-full cursor-pointer items-center justify-center rounded-lg bg-brand-crimson-solid px-4 text-sm font-semibold text-white transition-opacity hover:opacity-95"
        >
          Activate Editor Account
        </button>
      </form>
    {/if}
  </div>
</div>
