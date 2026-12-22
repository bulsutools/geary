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
  class="group flex flex-col focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-crimson rounded-2xl"
>
  <div class="mb-2.5 flex aspect-[2/1] md:mb-3.5 md:aspect-[16/10] w-full items-center justify-center rounded-2xl bg-brand-crimson-wash text-brand-crimson transition-colors duration-150 group-hover:bg-brand-crimson-solid group-hover:text-white">
    {#if icon}
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" class="size-10 md:size-12 transition-transform duration-150 group-hover:scale-105">
        <path d={CATEGORY_ICON_PATHS[icon]} />
      </svg>
    {:else}
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" class="size-10 md:size-12 transition-transform duration-150 group-hover:scale-105">
        <path d="M12 7v14 M3 18V5a2 2 0 0 1 2-2h2a5 5 0 0 1 5 4 5 5 0 0 1 5-4h2a2 2 0 0 1 2 2v13a1 1 0 0 1-1 1h-3a5 5 0 0 0-5 2 5 5 0 0 0-5-2H4a1 1 0 0 1-1-1Z" />
      </svg>
    {/if}
  </div>

  {#if article.categoryLabel}
    <p class="text-xs font-medium text-ink-muted">
      {article.categoryLabel}
    </p>
  {/if}

  <h3 class="mt-1 font-heading text-lg font-bold md:text-base leading-snug text-ink-primary transition-colors duration-150 group-hover:text-brand-crimson">
    {article.title}
  </h3>

  {#if article.updatedDate}
    <p class="mt-1.5 text-xs text-ink-muted">
      <time datetime={article.updatedDate}>{formatArticleDate(new Date(article.updatedDate))}</time>
    </p>
  {/if}
</a>
