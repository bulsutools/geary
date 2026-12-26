<script lang="ts" generics="T extends string">
  import { Select } from 'bits-ui';
  import { control } from './management-styles';

  let {
    value = $bindable(), options, label, name, disabled = false, onChange, class: style = control,
  }: {
    value: T;
    options: Record<string, string>;
    label: string;
    name?: string;
    disabled?: boolean;
    onChange?: (value: T) => void;
    class?: string;
  } = $props();

  function select(next: string) {
    if (!Object.hasOwn(options, next)) return;
    value = next as T;
    onChange?.(value);
  }
</script>

<Select.Root type="single" {name} {value} {disabled} onValueChange={select}>
  <Select.Trigger aria-label={label}
    class={style + ' group inline-flex min-w-0 max-w-full items-center justify-between gap-2 text-left transition-colors hover:border-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson disabled:cursor-default disabled:opacity-60'}>
    <span class="truncate">{options[value] ?? value}</span>
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"
      class="size-4 shrink-0 motion-safe:transition-transform group-data-[state=open]:rotate-180">
      <path stroke-linecap="round" stroke-linejoin="round" d="m5 7.5 5 5 5-5" />
    </svg>
  </Select.Trigger>
  <Select.Portal>
    <Select.Content sideOffset={5} collisionPadding={8}
      class="geary-popover z-[70] max-h-[min(18rem,var(--bits-select-content-available-height))] max-w-[calc(100vw-2rem)] min-w-[var(--bits-select-anchor-width)] overflow-y-auto overscroll-contain rounded-xl border border-border-subtle bg-surface-card p-1 shadow-lg">
      {#each Object.entries(options) as [key, text] (key)}
        <Select.Item value={key} label={text} class="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-primary data-highlighted:bg-surface-subtle data-selected:font-semibold data-selected:text-brand-crimson">
          <span class="min-w-0 flex-1 break-words">{text}</span>
          {#if value === key}
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="size-4 shrink-0"><path d="m4 10 4 4 8-8" /></svg>
          {/if}
        </Select.Item>
      {/each}
    </Select.Content>
  </Select.Portal>
</Select.Root>
