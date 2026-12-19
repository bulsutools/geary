<script lang="ts">
  import { onMount } from 'svelte';
  let { siteKey, token = $bindable('') }: { siteKey: string; token?: string } = $props();
  let widgetError = $state(false);
  type Turnstile = {
    render: (element: HTMLElement, options: Record<string, unknown>) => string;
    reset: (id: string) => void;
    remove: (id: string) => void;
  };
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
    if (!siteKey || disposed) { widgetError = true; return; }
    widgetError = false;
    const render = () => {
      const api = turnstile();
      if (!api || disposed || !widgetContainer) return;
      if (widgetId) api.remove(widgetId);
      try { widgetId = api.render(widgetContainer, {
        sitekey: siteKey,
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
    token = '';
    loadWidget();
    return () => { token = ''; disposed = true; clearTimeout(scriptTimer); if (widgetId) turnstile()?.remove(widgetId); };
  });

</script>
<div bind:this={widgetContainer}></div>
{#if widgetError || !siteKey}
  <p role="alert" class="text-sm text-brand-crimson">Verification is unavailable. Please try again.
    {#if siteKey}<button type="button" onclick={loadWidget} class="font-semibold underline">Retry verification</button>{/if}
  </p>
{/if}
