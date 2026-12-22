<script lang="ts">
  import AdminCalendarEditor from '#lib/components/AdminCalendarEditor.svelte';
  import type { PageProps } from './$types';
  const { data, form }: PageProps = $props();
</script>

<AdminCalendarEditor {data} {form} sharedHeader />
