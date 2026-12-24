<script lang="ts">
  import type { PageProps } from './$types';
  import AdminArticleEditor from '#lib/components/AdminArticleEditor.svelte';
  import AdminVerificationPanel from '#lib/components/admin/AdminVerificationPanel.svelte';

  const { data, form }: PageProps = $props();
</script>

<div class="space-y-4">
  <AdminArticleEditor
    cardResources={data.cardResources}
    mode="edit"
    initial={data.article}
    categories={data.categories}
    verifierName={data.verifierName}
    errorMessage={form?.error ?? null}
    saved={Boolean(form?.saved || data.saved)}
  />
  {#if data.review}
    <AdminVerificationPanel review={data.review} />
  {/if}
</div>
