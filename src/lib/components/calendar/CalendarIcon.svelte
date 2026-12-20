<script lang="ts">
  const paths = {
    sidebar: 'M4 5h16v14H4zM9 5v14',
    previous: 'm15 18-6-6 6-6',
    next: 'm9 18 6-6-6-6',
    search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-2 5 6 6',
    filters: 'M4 6h16M7 12h10m-7 6h4',
    down: 'm6 9 6 6 6-6',
    close: 'm6 6 12 12M6 18 18 6',
    calendar: 'M4 5h16v15H4zM8 3v4m8-4v4M4 10h16',
  };
  const { name, class: className = 'size-4' }: { name: keyof typeof paths; class?: string } = $props();
</script>

<svg aria-hidden="true" class={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
  <path d={paths[name]} />
</svg>
