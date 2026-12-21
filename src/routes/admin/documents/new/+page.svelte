<script lang="ts">
  import AdminDocumentEditor from '#lib/components/AdminDocumentEditor.svelte';
  import type { ActionData, PageData } from './$types';

  const { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<AdminDocumentEditor
  mode="create"
  document={data.document}
  offices={data.offices}
  verifierName={data.verifierName}
  errorMessage={form?.error ?? null}
/>
