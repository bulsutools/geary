<script lang="ts">
  import { Button } from 'bits-ui';
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
  let password = $state('');
  let confirmPassword = $state('');

  const passwordChecks = $derived([
    { label: 'At least 12 characters', met: password.length >= 12 },
    { label: 'Uppercase letter (A–Z)', met: /[A-Z]/.test(password) },
    { label: 'Lowercase letter (a–z)', met: /[a-z]/.test(password) },
    { label: 'Number (0–9)', met: /\d/.test(password) },
    { label: 'Special character (!@#$...)', met: /[^A-Za-z0-9]/.test(password) },
  ]);
  const allChecksMet = $derived(passwordChecks.every((c) => c.met));
  const passwordsMatch = $derived(password.length > 0 && password === confirmPassword);
  const mismatchError = $derived(
    confirmPassword.length > 0 && password !== confirmPassword
      ? 'Passwords do not match.'
      : null,
  );
</script>

<div class="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
  <div class="rounded-2xl border border-border-subtle bg-surface-card p-6 sm:p-8">
    <div class="flex items-center gap-2.5">
      <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" class="h-7 w-7 shrink-0">
        <g fill="var(--color-brand-crimson)">
          <rect x="13" y="2" width="6" height="28" rx="1.5" />
          <rect x="13" y="2" width="6" height="28" rx="1.5" transform="rotate(45 16 16)" />
          <rect x="13" y="2" width="6" height="28" rx="1.5" transform="rotate(90 16 16)" />
          <rect x="13" y="2" width="6" height="28" rx="1.5" transform="rotate(135 16 16)" />
          <circle cx="16" cy="16" r="10.5" />
        </g>
        <circle cx="16" cy="16" r="6.5" fill="var(--color-brand-gold)" />
        <circle cx="16" cy="16" r="3.4" fill="var(--color-canvas-paper)" />
      </svg>
      <h1 class="font-heading text-2xl font-bold text-ink-primary">Geary Invite</h1>
    </div>

    {#if !data.valid}
      <p role="alert" class="mt-4 rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-3.5 py-2.5 text-sm text-brand-crimson">
        This invite link is invalid, expired, or has already been used.
      </p>
      <a href="/admin/login" class="mt-4 inline-block text-sm font-medium text-brand-crimson hover:underline">
        Go to Admin Sign In
      </a>
    {:else}
      <p class="mt-2 text-sm text-ink-secondary">
        Create your Geary Editor account
      </p>

      <form method="POST" class="mt-5 space-y-4">
        <label class="block text-sm">
          <span class="font-medium text-ink-primary">Email</span>
          <input
            type="email"
            value={data.email}
            readonly
            aria-readonly="true"
            class="mt-1 h-10 w-full cursor-not-allowed rounded-lg border border-border-subtle bg-surface-subtle px-3 text-sm text-ink-secondary"
          />
        </label>
        <label class="block text-sm">
          <span class="font-medium text-ink-primary">Password</span>
          <input
            type="password"
            name="password"
            bind:value={password}
            required
            minlength="12"
            autocomplete="new-password"
            class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
          />
        </label>
        <ul aria-label="Password strength checklist" class="space-y-1 text-xs">
          {#each passwordChecks as item (item.label)}
            <li class={`flex items-center gap-1.5 ${item.met ? 'text-emerald-700 dark:text-emerald-300' : 'text-ink-muted'}`}>
              <span aria-hidden="true">{item.met ? '✓' : '○'}</span>
              <span>{item.label}</span>
            </li>
          {/each}
        </ul>
        <label class="block text-sm">
          <span class="font-medium text-ink-primary">Confirm Password</span>
          <input
            type="password"
            name="confirmPassword"
            bind:value={confirmPassword}
            required
            minlength="12"
            autocomplete="new-password"
            class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
          />
        </label>
        {#if mismatchError || form?.error}
          <p role="alert" class="text-sm font-medium text-brand-crimson">
            {mismatchError ?? form?.error}
          </p>
        {/if}
        <Button.Root
          type="submit"
          disabled={!allChecksMet || !passwordsMatch}
          class="flex h-11 w-full cursor-pointer items-center justify-center rounded-lg bg-brand-crimson-solid px-4 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Create Account
        </Button.Root>
      </form>
    {/if}
  </div>
</div>

