<script lang="ts">
  import { CATEGORY_ICON_PATHS, type CategoryMeta } from '../../data/categories';

  interface Props {
    category: CategoryMeta;
  }

  const { category }: Props = $props();
</script>

<a
  href={`/guides?category=${category.slug}`}
  class="group flex flex-col justify-between rounded-xl border border-border-subtle bg-surface-card p-5 transition-colors duration-150 hover:border-brand-crimson"
>
  <div class="mb-4">
    <div class="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-brand-crimson-wash text-brand-crimson">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5">
        <path d={CATEGORY_ICON_PATHS[category.icon]} />
      </svg>
    </div>
  </div>

  <div class="flex items-center justify-between gap-3">
    <h2 class="font-heading text-lg font-bold text-ink-primary group-hover:text-brand-crimson transition-colors duration-150">
      {category.title}
    </h2>
    <span
      aria-hidden="true"
      class="inline-flex shrink-0 items-center text-brand-crimson group-hover:translate-x-0.5 group-hover:text-brand-crimson-hover transition-all duration-150"
    >
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        stroke-width="1.75"
        class="h-3.5 w-3.5"
      >
        <path stroke-linecap="round" stroke-linejoin="round" d="M3.5 8h9M9 4.5 12.5 8 9 11.5" />
      </svg>
    </span>
  </div>
</a>
