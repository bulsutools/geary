<script lang="ts">
  import { page } from '$app/state';
  import PencilIcon from './PencilIcon.svelte';
  import { copyText } from '#lib/copy-text';
  const { title, articleUrl, kind, onSuggest }: { title: string; articleUrl: string; kind: string; onSuggest?: (event: MouseEvent) => void } = $props();

  const editTarget = $derived.by(() => {
    if (!page.data.adminUser) return null;
    const [, domain, slug] = page.url.pathname.split('/');
    if (!slug) return null;
    if (domain === 'guides') return { href: `/admin/articles/${encodeURIComponent(slug)}`, label: 'Edit Guide' };
    if (domain === 'documents') return { href: `/admin/documents/${encodeURIComponent(slug)}`, label: 'Edit Document' };
    if (domain === 'directories') return { href: `/admin/directories/${encodeURIComponent(slug)}`, label: 'Edit Directory' };
    return null;
  });

  let canNativeShare = $state(false);
  let copied = $state(false);
  let resetTimer: number | undefined;

  const fbShareUrl = $derived(
    `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(articleUrl)}`,
  );

  function handleNativeShare() {
    if (typeof navigator.share === 'function') {
      navigator.share({ title, url: articleUrl || window.location.href }).catch(() => {});
    }
  }

  function handleCopyLink() {
    void copyText(window.location.href).then((ok) => {
      if (!ok) return;
      copied = true;
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        copied = false;
      }, 1800);
    });
  }

  $effect(() => {
    canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
    return () => {
      window.clearTimeout(resetTimer);
    };
  });

</script>

<div
        role="group"
        aria-label={`Share this ${kind}`}
        class="flex flex-wrap items-center gap-0.5 text-ink-secondary opacity-80 transition-opacity duration-150 hover:opacity-100 focus-within:opacity-100"
      >
        {#if onSuggest}
          <button type="button" onclick={onSuggest} class="inline-flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-md px-1.5 text-xs font-medium transition-colors hover:bg-surface-subtle hover:text-brand-crimson focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-crimson">
            <PencilIcon /> Suggest an edit
          </button>
          {#if editTarget}
            <a href={editTarget.href} class="inline-flex h-7 items-center justify-center gap-1.5 rounded-md px-1.5 text-xs font-medium text-brand-crimson transition-colors hover:bg-brand-crimson-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-crimson">
              <PencilIcon /> {editTarget.label}
            </a>
          {/if}
        {/if}
        <button
          type="button"
          id={kind === 'student guide' ? 'article-native-share' : undefined}
          aria-label="Share"
          title="Share"
          onclick={handleNativeShare}
          class={`${
            canNativeShare ? 'inline-flex' : 'hidden'
          } h-7 w-7 cursor-pointer items-center justify-center rounded-md text-xs font-medium transition-colors duration-150 hover:bg-surface-subtle hover:text-brand-crimson focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-crimson`}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" class="h-3.5 w-3.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm0 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-7-5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm1.7-1.1 3.6-2.1m-3.6 3.3 3.6 2.1" />
          </svg>
        </button>

        <a
          href={fbShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on Facebook"
          title="Share on Facebook"
          class="inline-flex h-7 w-7 items-center justify-center rounded-md text-xs font-medium transition-colors duration-150 hover:bg-surface-subtle hover:text-brand-crimson focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-crimson"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" class="h-3.5 w-3.5">
            <path d="M11.5 17.5v-6.8h2.3l.35-2.65H11.5V6.35c0-.77.22-1.3 1.32-1.3h1.41V2.68c-.24-.03-1.08-.1-2.06-.1-2.04 0-3.44 1.24-3.44 3.53v1.94H6.4v2.65h2.33v6.8h2.77Z" />
          </svg>
        </a>

        <button
          type="button"
          id={kind === 'student guide' ? 'article-copy-link' : undefined}
          aria-label="Copy link"
          title="Copy link"
          onclick={handleCopyLink}
          class={`inline-flex h-7 min-w-7 cursor-pointer items-center justify-center gap-1 rounded-md px-1.5 text-xs font-medium transition-colors duration-150 hover:bg-surface-subtle hover:text-brand-crimson focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-crimson ${
            copied ? 'text-brand-crimson' : ''
          }`}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" class="h-3.5 w-3.5 shrink-0">
            <path stroke-linecap="round" stroke-linejoin="round" d="M8.5 11.5a3.5 3.5 0 0 0 4.95 0l2.12-2.12a3.5 3.5 0 0 0-4.95-4.95L9.4 5.65m2.1 2.85a3.5 3.5 0 0 0-4.95 0L4.43 10.62a3.5 3.5 0 1 0 4.95 4.95l1.2-1.2" />
          </svg>
          <span id={kind === 'student guide' ? 'article-copy-label' : undefined} class={copied ? '' : 'hidden'}>Copied</span>
        </button>

      </div>
