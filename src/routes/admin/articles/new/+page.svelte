<script lang="ts">
  import type { PageProps } from './$types';
  import AdminArticleEditor from '#lib/components/AdminArticleEditor.svelte';

  const { data, form }: PageProps = $props();
</script>

<AdminArticleEditor
  mode="create"
  categories={data.categories}
  verifierName={data.verifierName}
  errorMessage={form?.error ?? null}
/>
