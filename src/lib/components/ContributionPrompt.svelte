<script lang="ts">
  import { page } from '$app/state';
  import PencilIcon from './PencilIcon.svelte';
  const { onSuggest, kind = 'guide' }: { onSuggest: (event: MouseEvent) => void; kind?: 'guide' | 'document' | 'directory' } = $props();

  const editTarget = $derived.by(() => {
    if (!page.data.adminUser) return null;
    const [, domain, slug] = page.url.pathname.split('/');
    if (!slug) return null;
    if (domain === 'guides') return { href: `/admin/articles/${encodeURIComponent(slug)}`, label: 'Edit Guide' };
    if (domain === 'documents') return { href: `/admin/documents/${encodeURIComponent(slug)}`, label: 'Edit Document' };
    if (domain === 'directories') return { href: `/admin/directories/${encodeURIComponent(slug)}`, label: 'Edit Directory' };
    return null;
  });
</script>
<aside aria-label="Contribute" class={kind === 'guide' ? 'mt-4 rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5' : 'mt-4'}>
  {#if kind === 'guide'}
    <p class="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
      Contribute
    </p>
    <p class="mt-2 text-sm leading-relaxed text-ink-secondary">Found outdated information, an error, or something missing? Help us keep this guide accurate for every BulSUan.</p>
    {#if editTarget}
      <a href={editTarget.href} class="mt-3 inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-brand-crimson transition-colors hover:bg-brand-crimson-wash focus-visible:outline-2 focus-visible:outline-brand-crimson">
        <PencilIcon /> {editTarget.label}
      </a>
    {:else}
      <button type="button" onclick={onSuggest} class="mt-3 inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-brand-crimson transition-colors hover:bg-brand-crimson-wash focus-visible:outline-2 focus-visible:outline-brand-crimson">
        <PencilIcon /> Suggest an edit
      </button>
    {/if}
  {:else}
    <h2 class="mb-3 inline-flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5 shrink-0 text-brand-crimson">
        <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.623l4.353-1.32a2 2 0 0 0 .83-.5zM15 5l4 4" />
      </svg>
      <span>Contribute</span>
    </h2>
    <div class="rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
      <p class="text-sm leading-relaxed text-ink-secondary">Found outdated information, an error, or something missing? Help us keep this {kind} accurate for every BulSUan.</p>
      {#if editTarget}
        <a href={editTarget.href} class="mt-3 inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-brand-crimson transition-colors hover:bg-brand-crimson-wash focus-visible:outline-2 focus-visible:outline-brand-crimson">
          <PencilIcon /> {editTarget.label}
        </a>
      {:else}
        <button type="button" onclick={onSuggest} class="mt-3 inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-brand-crimson transition-colors hover:bg-brand-crimson-wash focus-visible:outline-2 focus-visible:outline-brand-crimson">
          <PencilIcon /> Suggest an edit
        </button>
      {/if}
    </div>
  {/if}
</aside>
