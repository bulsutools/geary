<script lang="ts">
  import { formatArticleDate } from '#lib/articles';
  import { CATEGORY_ICON_PATHS, type CategoryIcon } from '../../data/categories';

  interface ArticleCardItem {
    slug: string;
    title: string;
    preview: string;
    categoryLabel?: string;
    updatedDate?: string;
  }

  interface Props {
    article: ArticleCardItem;
    icon?: CategoryIcon;
  }

  const { article, icon }: Props = $props();
</script>

<a
  href={`/guides/${article.slug}`}
  class="group flex flex-col justify-between rounded-xl border border-border-subtle bg-surface-card p-5 transition-colors duration-150 hover:border-brand-crimson"
>
  {#if icon}
    <div class="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-brand-crimson-wash text-brand-crimson">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5">
        <path d={CATEGORY_ICON_PATHS[icon]} />
      </svg>
    </div>
  {/if}

  <h3 class="font-heading text-base font-semibold leading-snug text-ink-primary group-hover:text-brand-crimson transition-colors duration-150">
    {article.title}
  </h3>

  <p class="mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink-secondary">
    {article.preview}
  </p>

  {#if article.categoryLabel}
    <p class="mt-2 text-xs font-medium text-ink-muted">
      {article.categoryLabel}
    </p>
  {/if}

  {#if article.updatedDate}
    <div class="mt-auto flex items-center justify-between gap-2 pt-3 text-xs text-ink-muted">
      <p>
        Last updated <time datetime={article.updatedDate}>{formatArticleDate(new Date(article.updatedDate))}</time>
      </p>
    </div>
  {/if}
</a>
