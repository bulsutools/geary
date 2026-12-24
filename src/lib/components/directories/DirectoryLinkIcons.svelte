<script lang="ts">
  import { Dialog } from 'bits-ui';
  import type { DirectoryLink } from '#lib/directory-schema';
  import { copyText } from '#lib/copy-text';
  const { links }: { links: DirectoryLink[] } = $props();
  const icons = {
    facebook: 'M14 21v-8h3l1-4h-4V7c0-1 .4-2 2-2h2V2h-3c-4 0-5 2-5 5v2H7v4h3v8',
    website: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM2 12h20M12 2a15 15 0 0 0 0 20 15 15 0 0 0 0-20Z',
    email: 'M3 5h18v14H3zM3 6l9 7 9-7',
    phone: 'm5 3 4 1 1 5-3 2a13 13 0 0 0 6 6l2-3 5 1 1 4c0 2-2 3-4 2C9 20 4 15 3 7 2 5 3 3 5 3Z',
    other: 'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2m2 6a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2',
  };
  const iconClass = 'inline-flex size-9 items-center justify-center rounded-lg text-ink-secondary hover:bg-surface-subtle hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson';
  const actionClass = 'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-surface-card px-3 py-2 text-sm font-semibold text-brand-crimson transition-colors hover:bg-brand-crimson-wash focus-visible:outline-2 focus-visible:outline-brand-crimson';
  const kinds = {
    phone: { title: 'Phone', action: 'Call' },
    email: { title: 'Email', action: 'Send email' },
    facebook: { title: 'Facebook', action: 'Open Facebook' },
    website: { title: 'Website', action: 'Open website' },
  };

  type ContactKind = keyof typeof kinds;
  let open = $state(false);
  let active = $state<{ link: DirectoryLink; kind: ContactKind } | null>(null);
  let copied = $state(false);
  let trigger: HTMLElement | undefined;
  let resetTimer: number | undefined;
  $effect(() => () => window.clearTimeout(resetTimer));

  function resetCopied() {
    window.clearTimeout(resetTimer);
    copied = false;
  }

  function contactKind(link: DirectoryLink): ContactKind | null {
    if (link.kind === 'phone' || /^tel:/i.test(link.url)) return 'phone';
    if (link.kind === 'email' || /^mailto:/i.test(link.url)) return 'email';
    if (link.kind === 'facebook') return 'facebook';
    try {
      if (/(^|\.)(facebook\.com|fb\.com|fb\.me)$/i.test(new URL(link.url).hostname)) return 'facebook';
    } catch { return null; }
    return link.kind === 'website' && isWebUrl(link.url) ? 'website' : null;
  }

  function isWebUrl(url: string) {
    try { return /^https?:$/.test(new URL(url).protocol); } catch { return false; }
  }

  /** Email address decoded, phone number as displayed (label), or the Facebook/website URL. */
  function detailValue(link: DirectoryLink, kind: ContactKind) {
    if (kind === 'facebook' || kind === 'website') return link.url;
    const raw = link.url.replace(/^(tel|mailto):/i, '').split('?')[0];
    if (kind === 'email') {
      try { return decodeURIComponent(raw); } catch { return raw; }
    }
    const label = link.label.replace(/^call\s+/i, '').trim();
    return /\d/.test(label) && /^[\d\s()+.-]+$/.test(label) ? label : raw;
  }

  /** Only allow tel:, mailto:, http:, https:. */
  function safeHref(url: string) {
    if (/^(tel|mailto):/i.test(url)) return url;
    try { return /^https?:$/.test(new URL(url).protocol) ? url : undefined; } catch { return undefined; }
  }

  function show(event: MouseEvent, link: DirectoryLink, kind: ContactKind) {
    event.stopPropagation();
    trigger = event.currentTarget as HTMLElement;
    resetCopied();
    active = { link, kind };
    open = true;
  }

  async function copy(value: string) {
    if (!(await copyText(value))) return;
    copied = true;
    window.clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => (copied = false), 1800);
  }
</script>

{#snippet icon(kind: keyof typeof icons, cls = 'size-4')}
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class={cls}><path d={icons[kind]} /></svg>
{/snippet}

<div class="flex flex-wrap gap-1">
  {#each links as link}
    {@const kind = contactKind(link)}
    {#if kind}
      <button type="button" onclick={(event) => show(event, link, kind)} aria-label={link.label} title={link.label} class={iconClass}>
        {@render icon(kind)}
      </button>
    {:else}
      <a href={link.url} aria-label={link.label} title={link.label}
        target={link.url.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer"
        class={iconClass}>
        {@render icon(link.kind)}
      </a>
    {/if}
  {/each}
</div>

{#if active}
  {@const { link, kind } = active}
  {@const value = detailValue(link, kind)}
  {@const label = link.label.trim()}
  {@const href = safeHref(link.url)}
  <Dialog.Root bind:open onOpenChange={(isOpen) => { if (!isOpen) resetCopied(); }}>
    <Dialog.Portal>
      <Dialog.Overlay class="geary-popover fixed inset-0 z-[60] bg-black/50" />
      <Dialog.Content
        onCloseAutoFocus={(event) => { event.preventDefault(); trigger?.focus(); }}
        class="geary-popover fixed left-1/2 top-1/2 z-[60] max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl border border-border-subtle bg-surface-card p-5 text-ink-primary shadow-2xl"
      >
        <div class="flex items-start justify-between gap-3">
          <Dialog.Title class="flex min-w-0 items-center gap-2 font-heading text-lg font-bold">
            <span class="text-brand-crimson">{@render icon(kind, 'size-5')}</span>
            {kinds[kind].title}
          </Dialog.Title>
          <Dialog.Close class="shrink-0 rounded-lg px-3 py-2 text-sm text-ink-secondary hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-crimson">Close</Dialog.Close>
        </div>
        <Dialog.Description class="sr-only">{kinds[kind].title} details</Dialog.Description>
        {#if label && label !== value && label.replace(/^(call|email)\s+/i, '').trim() !== value}
          <p class="mt-3 break-words text-sm text-ink-secondary">{label}</p>
        {/if}
        <p class="mt-2 select-all break-all text-base font-medium">{value}</p>
        <div class="mt-5 flex gap-2">
          {#if href}
            <a {href} target={kind === 'facebook' || kind === 'website' ? '_blank' : undefined} rel={kind === 'facebook' || kind === 'website' ? 'noopener noreferrer' : undefined} class={actionClass}>
              {@render icon(kind, 'size-4 shrink-0')}
              {kinds[kind].action}
            </a>
          {/if}
          <button type="button" onclick={() => copy(value)} class={actionClass}>
            {#if copied}
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0"><path d="m5 12 5 5 9-10" /></svg>
              Copied
            {:else}
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></svg>
              Copy
            {/if}
          </button>
        </div>
        <span class="sr-only" aria-live="polite">{copied ? 'Copied ' + value : ''}</span>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
{/if}
