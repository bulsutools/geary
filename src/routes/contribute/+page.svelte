<script lang="ts">
  import { useUnsavedChangesGuard } from '#lib/unsaved-changes.svelte';
  let formDirty = $state(false);
  let formSubmitting = $state(false);
  useUnsavedChangesGuard(() => formDirty, { isBypassed: () => formSubmitting });
  import type { PageProps } from './$types';
  import Breadcrumbs from '#lib/components/Breadcrumbs.svelte';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import { enhance } from '$app/forms';
  import { untrack } from 'svelte';
  import ContributionVerification from '#lib/components/ContributionVerification.svelte';

  const { data, form }: PageProps = $props();

  const submitted = untrack(() => form && 'values' in form ? form.values : undefined);
  let type = $state(submitted?.type ?? '');
  let message = $state(submitted?.message ?? '');
  let sourceUrl = $state(submitted?.sourceUrl ?? '');
  let name = $state(submitted?.name ?? '');
  let email = $state(submitted?.email ?? '');
  let privacyAccepted = $state(submitted?.privacyAccepted === 'yes');
  let token = $state('');
  let verificationAttempt = $state(0);
  let submitting = $state(false);
  let submitError = $state('');
  function resetWidget() {
    token = '';
    verificationAttempt += 1;
  }

  const canonicalUrl = $derived(new URL('/contribute', data.siteOrigin).href);
  const ogImageUrl = $derived(new URL('/og-image.png', data.siteOrigin).href);
</script>

<SeoHead
  title="Contribute - Geary"
  description="Report an outdated BulSU student guide, submit a student-written draft, or suggest a missing campus topic for Geary."
  {canonicalUrl}
  {ogImageUrl}
/>

<div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
  <div class="mb-8 border-b border-border-subtle pb-6 max-w-[65ch]">
    <Breadcrumbs
      items={[
        { label: 'Home', href: '/' },
        { label: 'Contribute' },
      ]}
    />

    <h1 class="mt-8 font-heading text-[1.75rem] sm:text-[2.25rem] font-bold leading-[1.2] tracking-[-0.02em] text-ink-primary">
      Contribute to Geary
    </h1>
  </div>

  <div class="max-w-3xl space-y-6">
    <section aria-label="Contribution submission form" class="rounded-xl border border-border-subtle bg-surface-card p-5 sm:p-6">
      {#if form?.success}
        <p role="status" class="mb-4 rounded-lg bg-emerald-500/10 p-3 text-sm text-ink-primary">Thank you. Your contribution has been received.</p>
      {/if}
      <form oninput={() => (formDirty = true)} onsubmit={() => (formSubmitting = true)} method="POST" class="space-y-4" use:enhance={() => {
        submitting = true;
        submitError = '';
        return async ({ result, update }) => {
          try {
            if (result.type === 'error') {
              submitError = 'Your contribution could not be sent. Please try again.';
              resetWidget();
              return;
            }
            await update({ reset: false });
            if (result.type === 'success') { type = ''; message = ''; sourceUrl = ''; name = ''; email = ''; privacyAccepted = false; }
            resetWidget();
          } finally { submitting = false; }
        };
      }}>
        <label class="block text-sm font-medium text-ink-primary">Contribution type
          <select name="type" bind:value={type} required class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm">
            <option value="" disabled>Choose a type</option>
            <option value="correction">Correction or outdated information</option>
            <option value="topic">Missing topic suggestion</option>
            <option value="draft">Student guide draft</option>
            <option value="source">Source or reference</option>
          </select>
        </label>
        <label class="block text-sm font-medium text-ink-primary">Message
          <textarea name="message" bind:value={message} required maxlength="10000" rows="6" class="mt-1 w-full rounded-lg border border-border-strong bg-canvas-paper p-3 text-sm"></textarea>
        </label>
        <label class="block text-sm font-medium text-ink-primary">Source or draft link <span class="font-normal text-ink-muted">(optional)</span>
          <input type="url" name="sourceUrl" bind:value={sourceUrl} maxlength="2048" placeholder="https://" class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
        </label>
        <div class="grid gap-4 sm:grid-cols-2">
          <label class="block text-sm font-medium text-ink-primary">Name <span class="font-normal text-ink-muted">(optional)</span>
            <input name="name" bind:value={name} maxlength="100" autocomplete="name" class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
          </label>
          <label class="block text-sm font-medium text-ink-primary">Email <span class="font-normal text-ink-muted">(optional)</span>
            <input type="email" name="email" bind:value={email} maxlength="254" autocomplete="email" class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm" />
          </label>
        </div>
        {#key verificationAttempt}
          <ContributionVerification siteKey={data.turnstileSiteKey} bind:token />
        {/key}
        <label class="flex items-start gap-2 text-sm text-ink-secondary">
          <input type="checkbox" name="privacyAccepted" value="yes" bind:checked={privacyAccepted} required class="mt-0.5 h-4 w-4 shrink-0 accent-brand-crimson" />
          <span>I agree to the <a href="/privacy" target="_blank" rel="noopener noreferrer" class="text-brand-crimson underline">Privacy Policy</a>.</span>
        </label>
        <input type="hidden" name="cf-turnstile-response" value={token} />
        {#if submitError || form?.error}<p role="alert" class="text-sm text-brand-crimson">{submitError || form?.error}</p>{/if}
        <button type="submit" disabled={submitting || !type || !message.trim() || !privacyAccepted || !token} class="rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{submitting ? 'Sending…' : 'Submit contribution'}</button>
      </form>
    </section>
  </div>
</div>

