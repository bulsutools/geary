<script lang="ts">
  import type { ResourceAction } from '#lib/resource-links';

  const { action, origin }: {
    action: ResourceAction;
    origin: ResourceAction['destination'];
  } = $props();
</script>

<a
  href={action.href}
  data-umami-event="cross-feature-navigation"
  data-umami-event-origin={origin}
  data-umami-event-destination={action.destination}
  class="inline-flex items-center rounded-sm py-1 text-sm font-medium text-brand-crimson underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-crimson"
>{action.label}</a>
