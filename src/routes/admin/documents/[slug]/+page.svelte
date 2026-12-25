<script lang="ts">
  import AdminDocumentEditor from '#lib/components/AdminDocumentEditor.svelte';
  import type { ActionData, PageData } from './$types';

  const { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<AdminDocumentEditor
  mode="edit"
  document={data.document}
  offices={data.offices}
  errorMessage={form?.error ?? null}
  savedMessage={form?.saved || data.saved ? 'Document saved.' : null}
/>
