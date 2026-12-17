<script lang="ts">
  import type { PageProps } from './$types';
  import Breadcrumbs from '#lib/components/Breadcrumbs.svelte';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import { enhance } from '$app/forms';
  import { onMount, untrack } from 'svelte';

  const { data, form }: PageProps = $props();

  type Turnstile = {
    render: (element: HTMLElement, options: Record<string, unknown>) => string;
    reset: (id: string) => void;
    remove: (id: string) => void;
  };
  const submitted = untrack(() => form && 'values' in form ? form.values : undefined);
  let type = $state(submitted?.type ?? '');
  let message = $state(submitted?.message ?? '');
  let sourceUrl = $state(submitted?.sourceUrl ?? '');
  let name = $state(submitted?.name ?? '');
  let email = $state(submitted?.email ?? '');
  let privacyAccepted = $state(submitted?.privacyAccepted === 'yes');
  let token = $state('');
  let widgetError = $state(false);
  let submitting = $state(false);
  let submitError = $state('');
  let widgetContainer: HTMLDivElement;
  let widgetId: string | undefined;
  let disposed = false;
  let scriptTimer: ReturnType<typeof setTimeout> | undefined;
  const turnstile = () => (window as Window & { turnstile?: Turnstile }).turnstile;

  function resetWidget() {
    token = '';
    if (widgetId) turnstile()?.reset(widgetId);
  }

  function loadWidget() {
    if (!data.turnstileSiteKey || disposed) { widgetError = true; return; }
    widgetError = false;
    const render = () => {
      const api = turnstile();
      if (!api || disposed || !widgetContainer) return;
      if (widgetId) api.remove(widgetId);
      try { widgetId = api.render(widgetContainer, {
        sitekey: data.turnstileSiteKey,
        size: 'flexible',
        'response-field': false,
        callback: (value: string) => { token = value; widgetError = false; },
        'expired-callback': () => { token = ''; },
        'error-callback': () => { token = ''; widgetError = true; },
      }); } catch { widgetError = true; }
    };
    if (turnstile()) { render(); return; }
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => { clearTimeout(scriptTimer); render(); };
    script.onerror = () => { clearTimeout(scriptTimer); script.remove(); if (!disposed) widgetError = true; };
    clearTimeout(scriptTimer);
    scriptTimer = setTimeout(() => { script.remove(); if (!disposed) widgetError = true; }, 10000);
    document.head.appendChild(script);
  }

  onMount(() => {
    loadWidget();
    return () => { disposed = true; clearTimeout(scriptTimer); if (widgetId) turnstile()?.remove(widgetId); };
  });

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
      <form method="POST" class="space-y-4" use:enhance={() => {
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
        <div bind:this={widgetContainer}></div>
        <label class="flex items-start gap-2 text-sm text-ink-secondary">
          <input type="checkbox" name="privacyAccepted" value="yes" bind:checked={privacyAccepted} required class="mt-0.5 h-4 w-4 shrink-0 accent-brand-crimson" />
          <span>I agree to the <a href="/privacy" target="_blank" rel="noopener noreferrer" class="text-brand-crimson underline">Privacy Policy</a>.</span>
        </label>
        <input type="hidden" name="cf-turnstile-response" value={token} />
        {#if widgetError || !data.turnstileSiteKey}
          <div role="alert" class="text-sm text-brand-crimson">Verification is unavailable. Please try again.
            {#if data.turnstileSiteKey}<button type="button" onclick={loadWidget} class="font-semibold underline">Retry verification</button>{/if}
          </div>
        {/if}
        {#if submitError || form?.error}<p role="alert" class="text-sm text-brand-crimson">{submitError || form?.error}</p>{/if}
        <button type="submit" disabled={submitting || !type || !message.trim() || !privacyAccepted || !token} class="rounded-lg bg-brand-crimson-solid px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{submitting ? 'Sending…' : 'Submit contribution'}</button>
      </form>
    </section>
  </div>
</div>
