<script lang="ts">
  import type { PageProps } from './$types';
  import AdminArticleEditor from '#lib/components/AdminArticleEditor.svelte';

  const { data, form }: PageProps = $props();
</script>

<div class="space-y-4">
  <AdminArticleEditor
    cardResources={data.cardResources}
    mode="edit"
    initial={data.article}
    categories={data.categories}
    errorMessage={form?.error ?? null}
    saved={Boolean(form?.saved || data.saved)}
  />
</div>
