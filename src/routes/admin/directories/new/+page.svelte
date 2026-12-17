<script lang="ts">
  import { enhance } from '$app/forms';
  import { CATEGORY_ICON_PATHS, CATEGORY_ICONS } from '../../../../data/categories';
  import type { ActionData } from './$types';

  const { form }: { form: ActionData } = $props();
  let title = $state('');
  let slug = $state('');
  let slugTouched = $state(false);
  let description = $state('');
  let icon = $state<(typeof CATEGORY_ICONS)[number]>('document');
  let sourceLabel = $state('');
  let sourceUrl = $state('');

  function handleTitleInput(value: string) {
    title = value;
    if (!slugTouched) {
      slug = value
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[^\w\s-]/g, '')
        .trim()
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
    }
  }
</script>

<div class="mx-auto max-w-2xl space-y-6">
  <header class="flex items-center gap-3 border-b border-border-subtle pb-4">
    <a href="/admin/directories" class="text-sm font-medium text-ink-secondary hover:text-brand-crimson">
      ← Directories
    </a>
    <h1 class="font-heading text-xl font-bold text-ink-primary">New Directory</h1>
  </header>

  {#if form?.error}
    <p role="alert" class="rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-2.5 text-sm text-brand-crimson">
      {form.error}
    </p>
  {/if}

  <form method="POST" action="?/create" use:enhance class="rounded-xl border border-border-subtle bg-surface-card p-6 space-y-4">
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <label for="dir-title" class="block text-xs font-medium text-ink-secondary">Directory Name</label>
        <input
          id="dir-title"
          name="title"
          type="text"
          value={title}
          oninput={(e) => handleTitleInput((e.currentTarget as HTMLInputElement).value)}
          required
          placeholder="e.g. University Administration"
          class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
        />
      </div>
      <div>
        <label for="dir-slug" class="block text-xs font-medium text-ink-secondary">URL Slug</label>
        <input
          id="dir-slug"
          name="slug"
          type="text"
          bind:value={slug}
          oninput={() => (slugTouched = true)}
          required
          placeholder="university-administration"
          class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
        />
      </div>
    </div>

    <div>
      <label for="dir-desc" class="block text-xs font-medium text-ink-secondary">Description</label>
      <textarea
        id="dir-desc"
        name="description"
        rows="2"
        bind:value={description}
        required
        placeholder="Concise description of what students can find here."
        class="mt-1 w-full rounded-lg border border-border-strong bg-canvas-paper p-3 text-sm text-ink-primary"
      ></textarea>
    </div>

    <div>
      <span class="block text-xs font-medium text-ink-secondary">Icon</span>
      <input type="hidden" name="icon" value={icon} />
      <div class="mt-2 flex flex-wrap gap-2">
        {#each CATEGORY_ICONS as iconOption (iconOption)}
          <button
            type="button"
            onclick={() => (icon = iconOption)}
            title={iconOption}
            class="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-colors {icon === iconOption
              ? 'border-brand-crimson bg-brand-crimson-wash text-brand-crimson'
              : 'border-border-subtle bg-canvas-paper text-ink-secondary hover:border-brand-crimson'}"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5">
              <path d={CATEGORY_ICON_PATHS[iconOption]} />
            </svg>
          </button>
        {/each}
      </div>
    </div>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <label for="dir-source-label" class="block text-xs font-medium text-ink-secondary">Official Source Label</label>
        <input
          id="dir-source-label"
          name="sourceLabel"
          type="text"
          bind:value={sourceLabel}
          required
          placeholder="BulSU Official Directory"
          class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
        />
      </div>
      <div>
        <label for="dir-source-url" class="block text-xs font-medium text-ink-secondary">Source URL (optional)</label>
        <input
          id="dir-source-url"
          name="sourceUrl"
          type="url"
          bind:value={sourceUrl}
          placeholder="https://bulsu.edu.ph/..."
          class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
        />
      </div>
    </div>

    <div class="flex justify-end gap-2 pt-2">
      <a href="/admin/directories" class="inline-flex h-10 items-center rounded-lg border border-border-subtle px-4 text-sm font-medium text-ink-secondary">
        Cancel
      </a>
      <button type="submit" class="h-10 cursor-pointer rounded-lg bg-brand-crimson-solid px-4 text-sm font-semibold text-white hover:bg-brand-crimson-hover">
        Create Directory
      </button>
    </div>
  </form>
</div>
