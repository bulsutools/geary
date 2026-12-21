<script lang="ts">
  import type { PageProps } from './$types';

  const { data }: PageProps = $props();

  const stats = $derived([
    { label: 'New Contributions', value: data.newContributions, href: '/admin/contributions' },
    { label: 'Student Guides', value: data.counts.articles, href: '/admin/articles' },
    { label: 'Documents', value: data.counts.documents, href: '/admin/documents' },
    { label: 'Directories', value: data.counts.directories, href: '/admin/directories' },
    { label: 'Calendar Events', value: data.counts.events, href: '/admin/calendar' },
    { label: 'Map Buildings', value: data.counts.buildings, href: '/admin/map' },
    { label: 'Map Locations', value: data.counts.locations, href: '/admin/map' },
  ]);
</script>

<div class="flex min-h-0 flex-1 flex-col">
  <h1 class="shrink-0 font-heading text-2xl font-bold text-ink-primary">Dashboard Overview</h1>

  <div class="mt-5 grid shrink-0 grid-cols-2 gap-4 sm:grid-cols-4">
    {#each stats as stat (stat.label)}
      <a
        href={stat.href}
        class="rounded-xl border border-border-subtle bg-surface-card p-4 transition-colors hover:border-brand-crimson"
      >
        <p class="text-xs font-medium text-ink-muted">{stat.label}</p>
        <p class="mt-1 font-heading text-2xl font-bold text-ink-primary">
          {#await stat.value}
            <span aria-label="Loading count">…</span>
          {:then count}
            {count}
          {/await}
        </p>
      </a>
    {/each}
  </div>

  <section class="mt-8 flex min-h-0 flex-1 flex-col">
    <h2 class="shrink-0 font-heading text-lg font-semibold text-ink-primary">
      {data.isAdmin ? 'Recent Audit Log' : 'Recent Content Changes'}
    </h2>
    {#if data.logs.length === 0}
      <p class="mt-3 rounded-xl border border-border-subtle bg-surface-card p-5 text-sm text-ink-secondary">
        {data.isAdmin ? 'No admin edits recorded yet.' : 'No content modifications recorded yet.'}
      </p>
    {:else}
      <div class="mt-3 min-h-0 flex-1 overflow-auto rounded-xl border border-border-subtle bg-surface-card [scrollbar-width:thin]">
        <table class="w-full text-left text-sm">
          <thead class="sticky top-0 z-10 border-b border-border-subtle bg-surface-subtle text-xs uppercase text-ink-muted">
          <tr>
            <th class="px-4 py-2.5">When</th>
            <th class="px-4 py-2.5">Actor</th>
            <th class="px-4 py-2.5">Action</th>
            <th class="px-4 py-2.5">Summary</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border-subtle">
          {#each data.logs as log (log.id)}
            <tr>
              <td class="whitespace-nowrap px-4 py-2.5 text-xs text-ink-muted">
                {log.createdAt.slice(0, 16).replace('T', ' ')}
              </td>
              <td class="whitespace-nowrap px-4 py-2.5 font-medium text-ink-primary">
                {log.actorLogin.includes('@') ? log.actorLogin : `@${log.actorLogin}`}
              </td>
              <td class="whitespace-nowrap px-4 py-2.5 text-xs uppercase text-brand-crimson">
                {log.action}
              </td>
              <td class="px-4 py-2.5 text-ink-secondary">{log.summary}</td>
            </tr>
          {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </section>
</div>
