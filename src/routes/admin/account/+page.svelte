<script lang="ts">
  import { useUnsavedChangesGuard } from '#lib/unsaved-changes.svelte';
  let formDirty = $state(false);
  let formSubmitting = $state(false);
  useUnsavedChangesGuard(() => formDirty, { isBypassed: () => formSubmitting });
  import { Button } from 'bits-ui';
  import { enhance } from '$app/forms';
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
  let firstName = $state('');
  let lastName = $state('');
  let position = $state('');
  let saving = $state(false);
  let savedNotice = $state(false);

  $effect(() => {
    firstName = data.profile.firstName;
    lastName = data.profile.lastName;
    position = data.profile.position;
  });
</script>

<div class="mx-auto max-w-xl">
  <h1 class="font-heading text-2xl font-bold text-ink-primary">Account Settings</h1>

  {#if form?.error}
    <p role="alert" class="mt-4 rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-2.5 text-sm text-brand-crimson">
      {form.error}
    </p>
  {/if}

  <form oninput={() => (formDirty = true)} onsubmit={() => (formSubmitting = true)}
    method="POST"
    use:enhance={() => {
      saving = true;
      savedNotice = false;
      return async ({ result, update }) => {
        try {
          await update({ reset: false });
          if (result.type === 'success') {
            savedNotice = true;
          }
        } finally {
          saving = false;
        }
      };
    }}
    class="mt-6 space-y-4 rounded-xl border border-border-subtle bg-surface-card p-6"
  >
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <label class="block text-sm">
        <span class="font-medium text-ink-primary">First Name</span>
        <input
          type="text"
          name="firstName"
          bind:value={firstName}
          maxlength="100"
          class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
        />
      </label>
      <label class="block text-sm">
        <span class="font-medium text-ink-primary">Last Name</span>
        <input
          type="text"
          name="lastName"
          bind:value={lastName}
          maxlength="100"
          class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
        />
      </label>
    </div>

    <label class="block text-sm">
      <span class="font-medium text-ink-primary">Position</span>
      <input
        type="text"
        name="position"
        bind:value={position}
        maxlength="120"
        placeholder="e.g. Lead Developer, SG President, CICT Governor"
        class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary placeholder:text-ink-muted"
      />
    </label>

    <div class="flex items-center justify-end gap-3 pt-2">
      {#if savedNotice}
        <span class="text-xs font-medium text-emerald-700 dark:text-emerald-300">Saved</span>
      {/if}
      <Button.Root
        type="submit"
        disabled={saving}
        class="h-10 cursor-pointer rounded-lg bg-brand-crimson-solid px-4 text-sm font-semibold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {saving ? 'Saving…' : 'Save changes'}
      </Button.Root>
    </div>
  </form>
</div>


