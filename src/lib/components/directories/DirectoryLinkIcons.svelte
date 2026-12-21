<script lang="ts">
  import type { DirectoryLink } from '#lib/directory-schema';
  const { links }: { links: DirectoryLink[] } = $props();
  const icons = {
    facebook: 'M14 21v-8h3l1-4h-4V7c0-1 .4-2 2-2h2V2h-3c-4 0-5 2-5 5v2H7v4h3v8',
    website: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM2 12h20M12 2a15 15 0 0 0 0 20 15 15 0 0 0 0-20Z',
    email: 'M3 5h18v14H3zM3 6l9 7 9-7',
    phone: 'm5 3 4 1 1 5-3 2a13 13 0 0 0 6 6l2-3 5 1 1 4c0 2-2 3-4 2C9 20 4 15 3 7 2 5 3 3 5 3Z',
    other: 'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2m2 6a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2',
  };
</script>

<div class="flex flex-wrap gap-1">
  {#each links as link}
    <a href={link.url} aria-label={link.label} title={link.label}
      target={link.url.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer"
      class="inline-flex size-9 items-center justify-center rounded-lg text-ink-secondary hover:bg-surface-subtle hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="size-4"><path d={icons[link.kind]} /></svg>
    </a>
  {/each}
</div>
