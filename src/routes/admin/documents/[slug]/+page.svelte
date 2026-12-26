<script lang="ts">
  import AdminDocumentEditor from '#lib/components/AdminDocumentEditor.svelte';
  import MarkVerifiedButton from '#lib/components/admin/MarkVerifiedButton.svelte';
  import type { ActionData, PageData } from './$types';

  const { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<AdminDocumentEditor
  mode="edit"
  document={data.document}
  mapLocations={data.mapLocations}
  categories={data.categories}
  errorMessage={form?.error ?? null}
  savedMessage={form?.saved || data.saved ? 'Document saved.' : null}
>
  {#snippet headerAction()}
    <MarkVerifiedButton
      verifiedAt={data.freshness.verifiedAt}
      needsReview={data.freshness.needsReview}
    />
  {/snippet}
</AdminDocumentEditor>
