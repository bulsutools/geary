<script lang="ts">
  import { Button } from 'bits-ui';
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();

  const errorText = $derived.by(() => {
    if (form?.error) return form.error;
    switch (data.errorMessage) {
      case 'missing_oauth_config':
        return 'GitHub OAuth is not configured (missing GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, or SESSION_SECRET).';
      case 'invalid_state':
        return 'OAuth state mismatch. Please try signing in again.';
      case 'unauthorized':
        return 'Your GitHub account is not on the Geary admin allowlist.';
      case 'oauth_failed':
        return 'GitHub authentication failed. Please try again.';
      default:
        return data.errorMessage ? 'Authentication failed.' : null;
    }
  });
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
      <h1 class="font-heading text-2xl font-bold text-ink-primary">Geary Login</h1>
    </div>

    {#if errorText}
      <div role="alert" class="mt-4 rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-3.5 py-2.5 text-sm text-brand-crimson">
        {errorText}
      </div>
    {/if}

    <form method="POST" action="?/github" class="mt-6">
      <Button.Root
        type="submit"
        disabled={!data.oauthConfigured}
        class="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-crimson-solid px-4 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-brand-crimson"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" class="h-4 w-4">
          <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
        </svg>
        Continue with GitHub
      </Button.Root>
    </form>

    <div class="my-6 h-px bg-border-subtle"></div>

    <form method="POST" action="?/password" class="space-y-3.5">
      <label class="block text-sm">
        <span class="font-medium text-ink-primary">Email</span>
        <input
          type="email"
          name="email"
          required
          autocomplete="email"
          placeholder="editor@bulsu.edu.ph"
          class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
        />
      </label>
      <label class="block text-sm">
        <span class="font-medium text-ink-primary">Password</span>
        <input
          type="password"
          name="password"
          required
          autocomplete="current-password"
          class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
        />
      </label>
      <Button.Root
        type="submit"
        disabled={!data.passwordConfigured}
        class="flex h-11 w-full cursor-pointer items-center justify-center rounded-lg border border-border-strong bg-surface-subtle px-4 text-sm font-semibold text-ink-primary transition-colors hover:border-brand-crimson disabled:cursor-not-allowed disabled:opacity-50"
      >
        Sign in
      </Button.Root>
    </form>
  </div>
</div>

