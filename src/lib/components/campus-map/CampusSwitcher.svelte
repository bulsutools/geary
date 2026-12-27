<script lang="ts">
  import { Select } from 'bits-ui';
  import type { CampusSummary } from '#lib/map-types';

  interface Props {
    campuses: readonly CampusSummary[];
    value: string;
    onSelect: (campusId: string) => void;
    variant?: 'public' | 'admin';
    disabled?: boolean;
  }

  const {
    campuses,
    value,
    onSelect,
    variant = 'public',
    disabled = false,
  }: Props = $props();

  const orderedCampuses = $derived([...campuses].sort((a, b) => {
    if (a.id === 'main' && b.id !== 'main') return -1;
    if (b.id === 'main' && a.id !== 'main') return 1;
    return a.name.localeCompare(b.name, 'en');
  }));
  const activeCampus = $derived(orderedCampuses.find((c) => c.id === value) ?? orderedCampuses[0]);

  function handleChange(next: string) {
    if (!next || next === value) return;
    if (!campuses.some((c) => c.id === next)) return;
    onSelect(next);
  }
</script>

<Select.Root type="single" {value} {disabled} onValueChange={handleChange}>
  <Select.Trigger
    aria-label="Switch campus"
    class={variant === 'admin'
      ? 'group inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-canvas-paper px-2.5 text-xs font-semibold text-ink-primary transition-colors hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson disabled:cursor-not-allowed disabled:opacity-50'
      : 'group inline-flex h-[46px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-border-subtle bg-surface-card px-3.5 text-xs font-semibold text-ink-primary shadow-md transition-colors hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson sm:text-sm lg:h-[50px] lg:rounded-2xl'}
  >
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      class="size-3.5 shrink-0 text-brand-crimson sm:size-4"
    >
      <path stroke-linecap="round" stroke-linejoin="round" d="M12 21s-6-5.33-6-10a6 6 0 1 1 12 0c0 4.67-6 10-6 10Z" />
      <circle cx="12" cy="11" r="2" />
    </svg>
    <span class="truncate">
      {variant === 'admin' ? (activeCampus?.name ?? 'Main Campus') : (activeCampus?.shortName ?? 'Main')}
    </span>
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      class="size-3.5 shrink-0 text-ink-secondary motion-safe:transition-transform group-data-[state=open]:rotate-180 sm:size-4"
    >
      <path stroke-linecap="round" stroke-linejoin="round" d="m5 7.5 5 5 5-5" />
    </svg>
  </Select.Trigger>

  <Select.Portal>
    <Select.Content
      sideOffset={6}
      collisionPadding={12}
      align={variant === 'admin' ? 'start' : 'end'}
      class="geary-popover z-[70] max-h-[min(22rem,var(--bits-select-content-available-height))] w-60 max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain rounded-xl border border-border-subtle bg-surface-card p-1 shadow-lg"
    >
      {#each orderedCampuses as campus (campus.id)}
        <Select.Item
          value={campus.id}
          label={campus.name}
          class="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm text-ink-primary data-highlighted:bg-surface-subtle data-selected:text-brand-crimson"
        >
          <div class="min-w-0 flex-1">
            <p class="truncate font-semibold">{campus.name}</p>
            <p class="truncate text-xs text-ink-secondary">{campus.municipality}</p>
          </div>
          {#if value === campus.id}
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              class="size-4 shrink-0 text-brand-crimson"
            >
              <path d="m4 10 4 4 8-8" />
            </svg>
          {/if}
        </Select.Item>
      {/each}
    </Select.Content>
  </Select.Portal>
</Select.Root>
