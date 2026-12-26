<script lang="ts">
  import DirectoryEditor from './DirectoryEditor.svelte';
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
</script>

{#key data.directory.slug}
  <DirectoryEditor {data} {form} />
{/key}
