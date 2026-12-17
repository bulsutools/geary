<script lang="ts">
  import { enhance } from '$app/forms';
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
  const types: Record<string, string> = {
    correction: 'Correction', topic: 'Topic suggestion', draft: 'Article draft', source: 'Source',
  };
</script>

<div class="mx-auto w-full max-w-3xl space-y-5">
  <a href="/admin/contributions" class="inline-flex items-center gap-1 text-sm font-medium text-brand-crimson hover:underline">← Back to contributions</a>
  <div>
    <h1 class="font-heading text-2xl font-bold text-ink-primary">{types[data.contribution.type] ?? data.contribution.type}</h1>
    <p class="mt-1 text-xs text-ink-muted">{data.contribution.createdAt.slice(0, 16).replace('T', ' ')} UTC · {data.contribution.name || 'Anonymous'}</p>
  </div>
  {#if form?.error}<p role="alert" class="rounded-lg bg-brand-crimson-wash p-3 text-sm text-brand-crimson">{form.error}</p>{/if}
  {#if form?.saved}<p role="status" class="text-sm text-ink-secondary">Status updated.</p>{/if}
  <article class="space-y-5 rounded-xl border border-border-subtle bg-surface-card p-5 sm:p-6">
    <div>
      <h2 class="text-sm font-semibold text-ink-primary">Message</h2>
      <p class="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-primary">{data.contribution.message}</p>
    </div>
    {#if data.contribution.sourceUrl}
      <div><h2 class="text-sm font-semibold text-ink-primary">Source or draft link</h2><a href={data.contribution.sourceUrl} target="_blank" rel="noopener noreferrer" class="mt-2 block break-all text-sm text-brand-crimson underline">{data.contribution.sourceUrl}</a></div>
    {/if}
    {#if data.contribution.email}
      <div><h2 class="text-sm font-semibold text-ink-primary">Email</h2><p class="mt-2 break-all text-sm text-ink-secondary">{data.contribution.email}</p></div>
    {/if}
    <div class="flex flex-wrap items-end justify-between gap-4 border-t border-border-subtle pt-4">
      <form method="POST" action="?/updateStatus" use:enhance class="flex flex-wrap items-end gap-2">
        <label class="text-xs font-medium text-ink-secondary">Review status
          <select name="status" value={data.contribution.status} class="mt-1 block h-10 rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary">
            <option value="new">New</option><option value="in-review">In review</option><option value="resolved">Resolved</option>
          </select>
        </label>
        <button class="rounded-lg bg-brand-crimson-solid px-4 py-2.5 text-xs font-semibold text-white">Save status</button>
      </form>
      {#if data.canDelete}
        <form method="POST" action="?/delete" use:enhance={({ cancel }) => { if (!confirm('Delete this contribution? This cannot be undone.')) cancel(); }}>
          <button class="rounded-lg border border-border-subtle px-3 py-2 text-xs font-medium text-brand-crimson hover:bg-brand-crimson-wash">Delete</button>
        </form>
      {/if}
    </div>
  </article>
</div>
