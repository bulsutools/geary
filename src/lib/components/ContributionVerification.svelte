<script lang="ts">
  import { onMount } from 'svelte';
  let { siteKey, token = $bindable('') }: { siteKey: string; token?: string } = $props();
  let widgetError = $state(false);
  type HCaptcha = {
    render: (element: HTMLElement, options: Record<string, unknown>) => string;
    reset: (id: string) => void;
    remove: (id: string) => void;
  };
  let widgetContainer: HTMLDivElement;
  let widgetId: string | undefined;
  let disposed = false;
  let scriptTimer: ReturnType<typeof setTimeout> | undefined;
  const hcaptcha = () => (window as Window & { hcaptcha?: HCaptcha }).hcaptcha;

  function resetWidget() {
    token = '';
    if (widgetId) hcaptcha()?.reset(widgetId);
  }

  function loadWidget() {
    if (!siteKey || disposed) { widgetError = true; return; }
    widgetError = false;
    const render = () => {
      const api = hcaptcha();
      if (!api || disposed || !widgetContainer) return;
      if (widgetId) api.remove(widgetId);
      try { widgetId = api.render(widgetContainer, {
        sitekey: siteKey,
        size: 'normal',
        callback: (value: string) => { token = value; widgetError = false; },
        'expired-callback': () => { token = ''; },
        'error-callback': () => { token = ''; widgetError = true; },
      }); } catch { widgetError = true; }
    };
    if (hcaptcha()) { render(); return; }
    const script = document.createElement('script');
    script.src = 'https://js.hcaptcha.com/1/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = () => { clearTimeout(scriptTimer); render(); };
    script.onerror = () => { clearTimeout(scriptTimer); script.remove(); if (!disposed) widgetError = true; };
    clearTimeout(scriptTimer);
    scriptTimer = setTimeout(() => { script.remove(); if (!disposed) widgetError = true; }, 10000);
    document.head.appendChild(script);
  }

  onMount(() => {
    token = '';
    loadWidget();
    return () => { token = ''; disposed = true; clearTimeout(scriptTimer); if (widgetId) hcaptcha()?.remove(widgetId); };
  });

</script>
<div bind:this={widgetContainer}></div>
{#if widgetError || !siteKey}
  <p role="alert" class="text-sm text-brand-crimson">Verification is unavailable. Please try again.
    {#if siteKey}<button type="button" onclick={loadWidget} class="font-semibold underline">Retry verification</button>{/if}
  </p>
{/if}
