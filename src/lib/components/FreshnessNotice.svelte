<script lang="ts">
  import { formatAdminDate } from '#lib/components/admin/management-styles';

  let {
    referenceDate,
    verifiedAt = null,
    kind = 'page',
  }: {
    referenceDate: string;
    verifiedAt?: string | null;
    kind?: string;
  } = $props();
</script>

<aside
  aria-label="Freshness notice"
  class="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900 [.dark_&]:text-amber-200"
>
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="mt-0.5 size-4 shrink-0"
  >
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" />
  </svg>
  <p>
    This {kind} hasn’t been verified in over a year
    ({verifiedAt ? `last verified ${formatAdminDate(verifiedAt)}` : `last updated ${formatAdminDate(referenceDate)}`}).
    Confirm details with the university office, or suggest an edit if anything changed.
  </p>
</aside>
