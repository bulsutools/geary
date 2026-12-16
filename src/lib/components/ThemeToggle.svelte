<script lang="ts">
  import { DropdownMenu } from 'bits-ui';

  type ThemePreference = 'light' | 'dark' | 'system';

  interface Props {
    class?: string;
  }

  const { class: className = '' }: Props = $props();

  const KEY = 'geary-theme';
  const OPTIONS: readonly { value: ThemePreference; label: string }[] = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'System default' },
  ];

  let isOpen = $state(false);
  let preference = $state<ThemePreference>('system');
  let isDark = $state(false);

  function readPreference(): ThemePreference {
    try {
      const saved = window.localStorage.getItem(KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        return saved;
      }
    } catch {}
    const fromDom = document.documentElement.dataset.themePreference;
    if (fromDom === 'light' || fromDom === 'dark' || fromDom === 'system') {
      return fromDom;
    }
    return 'system';
  }

  function applyTheme(pref: ThemePreference) {
    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    const systemDark = Boolean(mediaQuery && mediaQuery.matches);
    const resolvedDark = pref === 'dark' || (pref === 'system' && systemDark);
    preference = pref;
    isDark = resolvedDark;

    const root = document.documentElement;
    root.classList.toggle('dark', resolvedDark);
    root.dataset.themePreference = pref;
    root.dataset.themeResolved = resolvedDark ? 'dark' : 'light';
    root.style.colorScheme = resolvedDark ? 'dark' : 'light';
  }

  function selectPreference(pref: ThemePreference) {
    try {
      window.localStorage.setItem(KEY, pref);
    } catch {}
    applyTheme(pref);

  }

  $effect(() => {
    applyTheme(readPreference());

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

    const onSystemChange = () => {
      if (readPreference() === 'system') {
        applyTheme('system');
      }
    };

    mediaQuery?.addEventListener('change', onSystemChange);

    return () => {
      mediaQuery?.removeEventListener('change', onSystemChange);
    };
  });
</script>

<div class={`relative shrink-0 ${className}`}>
  <DropdownMenu.Root bind:open={isOpen}>
  <DropdownMenu.Trigger
    id="theme-toggle-button"
    type="button"
    aria-label="Choose color theme"
    class="inline-flex min-h-[44px] min-w-[44px] md:min-h-[40px] md:min-w-[40px] md:h-10 md:w-10 cursor-pointer items-center justify-center rounded-lg border border-border-subtle bg-surface-card text-ink-primary hover:border-brand-crimson hover:text-brand-crimson transition-colors duration-150"
  >
    <svg
      data-theme-trigger-icon="light"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      class={`h-[18px] w-[18px] ${isDark ? 'hidden' : ''}`}
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" />
    </svg>
    <svg
      data-theme-trigger-icon="dark"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      class={`h-[18px] w-[18px] ${isDark ? '' : 'hidden'}`}
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  </DropdownMenu.Trigger>

  <DropdownMenu.Content
    id="theme-toggle-menu"
    aria-label="Color theme"
    align="end"
    sideOffset={8}
    class="geary-popover z-50 w-48 rounded-xl border border-border-subtle bg-surface-card p-1.5 shadow-lg"
  >
    <DropdownMenu.RadioGroup value={preference}>
    {#each OPTIONS as opt (opt.value)}
      {@const isSelected = preference === opt.value}
      <DropdownMenu.RadioItem
        value={opt.value}
        data-theme-option={opt.value}
        onSelect={() => selectPreference(opt.value)}
        class={`flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-subtle focus-visible:bg-surface-subtle transition-colors duration-150 ${
          isSelected
            ? 'bg-brand-crimson-wash font-semibold text-brand-crimson'
            : 'font-medium text-ink-primary'
        }`}
      >
        <span class="flex items-center gap-2.5">
          {#if opt.value === 'light'}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="h-4 w-4 shrink-0"
            >
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" />
            </svg>
          {:else if opt.value === 'dark'}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="h-4 w-4 shrink-0"
            >
              <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
            </svg>
          {:else}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="h-4 w-4 shrink-0"
            >
              <rect x="2" y="3" width="20" height="14" rx="2" />
              <path d="M8 21h8m-4-4v4" />
            </svg>
          {/if}
          <span>{opt.label}</span>
        </span>
        <svg
          data-theme-check
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          stroke-width="2.25"
          stroke-linecap="round"
          stroke-linejoin="round"
          class={`h-4 w-4 shrink-0 text-brand-crimson ${isSelected ? '' : 'hidden'}`}
        >
          <path d="m4.5 10.5 3.5 3.5 7.5-8" />
        </svg>
      </DropdownMenu.RadioItem>
    {/each}
    </DropdownMenu.RadioGroup>
  </DropdownMenu.Content>
  </DropdownMenu.Root>
</div>
