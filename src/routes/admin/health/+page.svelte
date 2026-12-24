<script lang="ts">
  import { enhance } from '$app/forms';
  import OverviewPanel from '#lib/components/admin/OverviewPanel.svelte';
  import FreshnessIndicator from '#lib/components/admin/FreshnessIndicator.svelte';
  import { control, recordLink, secondaryAction } from '#lib/components/admin/management-styles';
  import type { ReviewClassification } from '#lib/freshness';
  import type { PageProps } from './$types';

  const { data, form }: PageProps = $props();
  const number = new Intl.NumberFormat('en-PH');
  const typeLabels: Record<string, string> = {
    guide: 'Student guide',
    document: 'Document',
    directory: 'Directory',
    calendar_event: 'Calendar event',
    map_location: 'Map location',
  };
</script>

<div class="mx-auto max-w-[90rem] space-y-5">
  {#if form?.error}
    <p role="alert" class="rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-3 text-sm text-brand-crimson">{form.error}</p>
  {/if}

  <OverviewPanel title="Resource Health" description="Average freshness includes only resources with a recorded verification date and a time-based review interval. Static and unverified resources are counted separately. Scores describe review urgency, not accuracy.">
    <div class="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <strong class="font-heading text-2xl font-bold text-ink-primary">{data.health.average == null ? '—' : Math.round(data.health.average)}</strong>
      <span class="text-sm text-ink-secondary">
        {data.health.scored ? `Average freshness across ${number.format(data.health.scored)} verified, time-reviewed records` : 'No scored records yet'}
      </span>
    </div>
    <ul class="mb-4 grid gap-2 text-sm sm:grid-cols-3 lg:grid-cols-5" aria-label="Freshness distribution">
      <li>Fresh <strong>{data.health.distribution.fresh}</strong></li>
      <li>Upcoming review <strong>{data.health.distribution.upcoming}</strong></li>
      <li>Review required <strong>{data.health.distribution.reviewRequired}</strong></li>
      <li>High-priority review <strong>{data.health.distribution.highPriority}</strong></li>
      <li>Critical review <strong>{data.health.distribution.critical}</strong></li>
    </ul>
    <ul class="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
      <li><a class={recordLink} href="/admin/health?status=approaching">Approaching review</a> <strong>{data.health.approaching}</strong></li>
      <li><a class={recordLink} href="/admin/health?status=overdue">Overdue review</a> <strong>{data.health.overdue}</strong></li>
      <li><a class={recordLink} href="/admin/health?status=critical">Critical review</a> <strong>{data.health.critical}</strong></li>
      <li><a class={recordLink} href="/admin/health?status=unverified">Unverified</a> <strong>{data.health.unverified}</strong></li>
      <li><a class={recordLink} href="/admin/health?status=outdated">Confirmed outdated</a> <strong>{data.health.outdated}</strong></li>
      <li><a class={recordLink} href="/admin/health?status=expired">Expired</a> <strong>{data.health.expired}</strong></li>
      <li><a class={recordLink} href="/admin/health?status=flagged">Flagged</a> <strong>{data.health.flagged}</strong></li>
      <li>Static <strong>{data.health.static}</strong></li>
    </ul>
    <ul class="mt-4 divide-y divide-border-subtle border-y border-border-subtle text-sm">
      {#each data.health.byType as item (item.type)}
        <li class="flex flex-wrap items-center justify-between gap-2 py-2">
          <a class={recordLink} href={'/admin/health?type=' + item.type}>{item.label}</a>
          <span class="text-xs text-ink-secondary">{item.average == null ? 'No scored records' : Math.round(item.average) + ' average'} · {item.unverified} unverified · {item.overdue} overdue · {item.flagged} flagged</span>
        </li>
      {/each}
    </ul>
  </OverviewPanel>

  <OverviewPanel title="Maintenance queue" description="Priority uses confirmed reliability problems, student impact, open flags, overdue time, and freshness.">
    <form method="GET" class="mb-4 flex flex-wrap gap-2">
      <input class={control} name="q" value={data.filters.q} placeholder="Search resources" aria-label="Search maintenance queue" />
      <select class={control} name="type" aria-label="Filter by resource type">
        <option value="all">All types</option>
        {#each Object.entries(typeLabels) as [value, label]}
          <option {value} selected={data.filters.type === value}>{label}</option>
        {/each}
      </select>
      <select class={control} name="status" aria-label="Filter by review state">
        <option value="all">All states</option>
        <option value="fresh">Fresh</option>
        <option value="upcoming">Upcoming review</option>
        <option value="review-required">Review required</option>
        <option value="high-priority">High-priority review</option>
        <option value="approaching">Approaching review</option>
        <option value="overdue">Overdue</option>
        <option value="critical">Critical review</option>
        <option value="unverified">Unverified</option>
        <option value="static">Static</option>
        <option value="outdated">Confirmed outdated</option>
        <option value="expired">Expired</option>
        <option value="superseded">Superseded</option>
        <option value="disputed">Disputed</option>
        <option value="flagged">Flagged</option>
      </select>
      <select class={control} name="sort" aria-label="Sort maintenance queue">
        <option value="priority" selected={data.filters.sort === 'priority'}>Priority</option>
        <option value="freshness" selected={data.filters.sort === 'freshness'}>Lowest freshness</option>
        <option value="overdue" selected={data.filters.sort === 'overdue'}>Most overdue</option>
        <option value="title" selected={data.filters.sort === 'title'}>Title</option>
      </select>
      <button class={secondaryAction} type="submit">Filter</button>
    </form>

    <ul class="space-y-3 md:hidden">
      {#each data.queue.rows as row (row.type + row.id)}
        <li class="rounded-lg border border-border-subtle p-3">
          <a class={recordLink} href={row.href}>{row.title}</a>
          <p class="text-xs text-ink-secondary">{typeLabels[row.type]}</p>
          <div class="mt-2"><FreshnessIndicator freshness={{ score: row.freshnessScore == null ? null : Math.round(row.freshnessScore), status: row.reviewStatus, classification: row.classification as ReviewClassification }} /></div>
          <p class="mt-2 text-xs text-ink-secondary">Last verified {row.lastVerifiedAt?.slice(0, 10) ?? 'not recorded'} · Next review {row.nextReviewAt?.slice(0, 10) ?? '—'}{#if row.daysOverdue} · {row.daysOverdue} days overdue{/if}</p>
          <p class="text-xs text-ink-secondary">Flags {row.openFlags || 'none'} · Maintainer {row.maintainer ?? 'none recorded'}</p>
          <form method="POST" action="?/verify" use:enhance class="mt-2 flex flex-wrap gap-3">
            <input type="hidden" name="resourceType" value={row.type} />
            <input type="hidden" name="resourceId" value={row.id} />
            <button class="cursor-pointer text-sm font-medium text-brand-crimson hover:underline" type="submit">Verify</button>
            <a class="text-sm text-ink-secondary hover:underline" href={row.reviewHref}>Review</a>
            <a class="text-sm text-ink-secondary hover:underline" href={row.href}>Edit</a>
          </form>
        </li>
      {:else}
        <li class="text-sm text-ink-secondary">No resources match these filters.</li>
      {/each}
    </ul>
    <div class="hidden overflow-x-auto md:block">
      <table class="min-w-[56rem] text-left text-sm">
        <thead class="text-xs text-ink-secondary">
          <tr>
            <th class="py-2 pr-3 font-medium">Resource</th>
            <th class="py-2 pr-3 font-medium">Freshness</th>
            <th class="py-2 pr-3 font-medium">Last verified</th>
            <th class="py-2 pr-3 font-medium">Next review</th>
            <th class="py-2 pr-3 font-medium">Flags</th>
            <th class="py-2 pr-3 font-medium">Maintainer</th>
            <th class="py-2 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          {#each data.queue.rows as row (row.type + row.id)}
            <tr class="border-t border-border-subtle align-top">
              <td class="py-3 pr-3">
                <a class={recordLink} href={row.href}>{row.title}</a>
                <p class="text-xs text-ink-secondary">{typeLabels[row.type]}</p>
              </td>
              <td class="py-3 pr-3"><FreshnessIndicator freshness={{ score: row.freshnessScore == null ? null : Math.round(row.freshnessScore), status: row.reviewStatus, classification: row.classification as ReviewClassification }} /></td>
              <td class="py-3 pr-3 whitespace-nowrap text-ink-secondary">{row.lastVerifiedAt?.slice(0, 10) ?? '—'}</td>
              <td class="py-3 pr-3 whitespace-nowrap text-ink-secondary">
                {row.nextReviewAt?.slice(0, 10) ?? '—'}
                {#if row.daysOverdue}<span class="block text-xs text-brand-crimson">{row.daysOverdue} days overdue</span>{/if}
              </td>
              <td class="py-3 pr-3 text-ink-secondary">{row.openFlags || '—'}</td>
              <td class="py-3 pr-3 text-ink-secondary">{row.maintainer ?? '—'}</td>
              <td class="py-3 whitespace-nowrap">
                <form method="POST" action="?/verify" use:enhance class="flex flex-wrap gap-2">
                  <input type="hidden" name="resourceType" value={row.type} />
                  <input type="hidden" name="resourceId" value={row.id} />
                  <button class="cursor-pointer text-sm font-medium text-brand-crimson hover:underline" type="submit">Verify</button>
                  <a class="text-sm text-ink-secondary hover:underline" href={row.reviewHref}>Review</a>
                  <a class="text-sm text-ink-secondary hover:underline" href={row.href}>Edit</a>
                </form>
              </td>
            </tr>
          {:else}
            <tr><td class="py-4 text-ink-secondary" colspan="7">No resources match these filters.</td></tr>
          {/each}
        </tbody>
      </table>
    </div>
    <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
      <p>{data.queue.total} matching resources</p>
      <div class="flex gap-2">
        {#if data.queue.page > 0}
          <a class={recordLink} href={'/admin/health?' + new URLSearchParams({ q: data.filters.q, type: data.filters.type, status: data.filters.status, sort: data.filters.sort, page: String(data.queue.page - 1) })}>Previous</a>
        {/if}
        {#if (data.queue.page + 1) * data.queue.pageSize < data.queue.total}
          <a class={recordLink} href={'/admin/health?' + new URLSearchParams({ q: data.filters.q, type: data.filters.type, status: data.filters.status, sort: data.filters.sort, page: String(data.queue.page + 1) })}>Next</a>
        {/if}
      </div>
    </div>
  </OverviewPanel>
</div>
