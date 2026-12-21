<script lang="ts">
  import type { PageProps } from './$types';
  import AdminArticleEditor from '#lib/components/AdminArticleEditor.svelte';

  const { data, form }: PageProps = $props();
</script>

<AdminArticleEditor
  cardResources={data.cardResources}
  mode="edit"
  initial={data.article}
  categories={data.categories}
  verifierName={data.verifierName}
  errorMessage={form?.error ?? null}
  saved={Boolean(form?.saved || data.saved)}
/>
