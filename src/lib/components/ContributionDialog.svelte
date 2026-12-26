<script lang="ts">
  import { Dialog } from 'bits-ui';
  import { deserialize } from '$app/forms';
  import ContributionVerification from './ContributionVerification.svelte';

  let { open = $bindable(false), context, siteKey, returnFocus }: {
    open?: boolean;
    context: { type: 'guide' | 'document' | 'directory' | 'map' | 'calendar'; slug: string; title: string; entityId?: string };
    siteKey: string;
    returnFocus?: HTMLElement;
  } = $props();

  let improvement = $state('');
  let message = $state('');
  let sourceUrl = $state('');
  let privacyAccepted = $state(false);
  let token = $state('');
  let verificationAttempt = $state(0);
  let submitting = $state(false);
  let error = $state('');
  let success = $state(false);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (submitting) return;
    submitting = true;
    error = '';
    const body = new FormData();
    if (context.entityId) body.set('canonicalEntityId', context.entityId);
    body.set('contextType', context.type);
    body.set('contextSlug', context.slug);
    body.set('improvement', improvement);
    body.set('type', 'correction');
    body.set('message', message);
    body.set('sourceUrl', sourceUrl);
    body.set('privacyAccepted', privacyAccepted ? 'yes' : '');
    body.set('cf-turnstile-response', token);
    try {
      const response = await fetch('/contribute', {
        method: 'POST', body, headers: { 'x-sveltekit-action': 'true' },
      });
      const result = deserialize(await response.text());
      if (result.type === 'success' && result.data?.success) {
        success = true;
        message = '';
        sourceUrl = '';
        improvement = '';
        privacyAccepted = false;
      } else {
        error = result.type === 'failure' && typeof result.data?.error === 'string'
          ? result.data.error : 'Your suggestion could not be sent. Please try again.';
      }
    } catch {
      error = 'Your suggestion could not be sent. Please check your connection and try again.';
    } finally {
      submitting = false;
      token = '';
      verificationAttempt += 1;
    }
  }
</script>

<Dialog.Root bind:open>
  <Dialog.Portal>
    <Dialog.Overlay class="geary-backdrop fixed inset-0 z-50 bg-black/50" />
    <Dialog.Content
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocus?.focus(); }}
      class="geary-popover fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border border-border-subtle bg-surface-card p-5 text-ink-primary shadow-2xl sm:p-6"
    >
      <div class="flex items-start justify-between gap-3">
        <Dialog.Title class="font-heading text-lg font-bold">Suggest an edit</Dialog.Title>
        <Dialog.Close class="rounded-md px-2 py-1 text-sm text-ink-secondary hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson">Close</Dialog.Close>
      </div>
      <Dialog.Description class="mt-2 text-sm text-ink-secondary">{context.title}</Dialog.Description>
      {#if success}
        <p role="status" class="mt-4 rounded-lg bg-emerald-500/10 p-3 text-sm">Thank you. Your suggestion has been received.</p>
      {:else}
        <form onsubmit={submit} class="mt-5 space-y-4" aria-busy={submitting}>
          <label class="block text-sm font-medium">What would you like to improve?
            <select bind:value={improvement} required class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3">
              <option value="" disabled>Choose an improvement</option>
              {#each ['Outdated information', 'Incorrect information', 'Missing information', 'Other improvement'] as option}
                <option value={option}>{option}</option>
              {/each}
            </select>
          </label>
          <label class="block text-sm font-medium">Suggested changes
            <textarea bind:value={message} required maxlength="9000" rows="5" class="mt-1 w-full rounded-lg border border-border-strong bg-canvas-paper p-3"></textarea>
          </label>
          <label class="block text-sm font-medium">Supporting source <span class="font-normal text-ink-muted">(optional)</span>
            <input type="url" bind:value={sourceUrl} maxlength="2048" placeholder="https://" class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3" />
          </label>
          {#key verificationAttempt}
            <ContributionVerification {siteKey} bind:token />
          {/key}
          <label class="flex items-start gap-2 text-sm text-ink-secondary">
            <input type="checkbox" bind:checked={privacyAccepted} required class="mt-0.5 h-4 w-4 shrink-0 accent-brand-crimson" />
            <span>I agree to the <a href="/privacy" target="_blank" rel="noopener noreferrer" class="text-brand-crimson underline">Privacy Policy</a>.</span>
          </label>
          {#if error}<p role="alert" class="text-sm text-brand-crimson">{error}</p>{/if}
          <button type="submit" disabled={submitting || !improvement || !message.trim() || !privacyAccepted || !token} class="rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white hover:bg-brand-crimson-hover focus-visible:outline-2 focus-visible:outline-brand-crimson disabled:cursor-not-allowed disabled:opacity-50">
            {submitting ? 'Sending…' : 'Submit suggestion'}
          </button>
        </form>
      {/if}
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
