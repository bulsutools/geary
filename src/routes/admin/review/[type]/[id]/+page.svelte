<script lang="ts">
  import AdminVerificationPanel from '#lib/components/admin/AdminVerificationPanel.svelte';
  import { recordLink } from '#lib/components/admin/management-styles';
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
  const editorHref = $derived.by(() => {
    if (data.review.type === 'guide') return '/admin/articles/' + encodeURIComponent(data.review.id);
    if (data.review.type === 'document') return '/admin/documents/' + encodeURIComponent(data.review.id);
    if (data.review.type === 'directory') return '/admin/directories/' + encodeURIComponent(data.review.id);
    if (data.review.type === 'calendar_event') return '/admin/calendar?' + new URLSearchParams({ event: data.review.id });
    const split = data.review.id.indexOf('::');
    if (split > 0) {
      return '/admin/map?' + new URLSearchParams({
        building: data.review.id.slice(0, split),
        location: data.review.id.slice(split + 2),
      });
    }
    return '/admin/map';
  });
</script>

<div class="mx-auto max-w-3xl space-y-4">
  <div>
    <p class="text-xs text-ink-secondary"><a class={recordLink} href="/admin/health">Resource Health</a></p>
    <h1 class="mt-1 font-heading text-2xl font-bold text-ink-primary">{data.review.title}</h1>
    <p class="mt-1 text-sm text-ink-secondary">Review this record without changing its content. <a class={recordLink} href={editorHref}>Open the editor</a></p>
  </div>
  {#if form?.error}
    <p role="alert" class="rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-3 text-sm text-brand-crimson">{form.error}</p>
  {/if}
  <AdminVerificationPanel review={data.review} />
</div>
