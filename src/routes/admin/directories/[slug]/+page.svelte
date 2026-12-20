<script lang="ts">
  import { confirmApplicabilityChange, confirmResourceRemoval } from '#lib/admin-relationship-impact';
  import AdminRelationshipLink from '#lib/components/AdminRelationshipLink.svelte';
  import { onMount, untrack } from 'svelte';
  import { page } from '$app/state';
  import type { DirectoryLink } from '#lib/directory-schema';
  import { enhance } from '$app/forms';
  import type { ActionData, PageData } from './$types';

  const { data, form }: { data: PageData; form: ActionData } = $props();
  const dir = $derived(data.directory);
  const initDir = untrack(() => dir);

  let title = $state(initDir.title);
  let description = $state(initDir.description);
  let updatedDate = $state(initDir.updatedDate.toISOString().slice(0, 10));
  const sources = $state(structuredClone(initDir.sources));
  let verifiedToggle = $state(Boolean(initDir.verifiedBy));
  let query = $state('');

  // Modal state for Add/Edit Record
  let modalOpen = $state(false);
  let editId = $state('');
  let recName = $state('');
  // Shared / org / program / office fields
  let recAcronym = $state('');
  let recScope = $state<'university-wide' | 'college-based'>('university-wide');
  let recCategory = $state('');
  let recCollegeAbbr = $state('');
  let recCollegeName = $state('');
  let recCampus = $state('Malolos');
  let recLocation = $state('');
  let recExamType = $state<'board' | 'non-board'>('non-board');
  let recMinGwa = $state('85%');
  let recIsNew = $state(false);
  let recEmails = $state('');
  let recPhone = $state('');
  let recordLinks = $state<DirectoryLink[]>([]);
  let recAliases = $state('');
  let recDetails = $state('');

  const verificationAction = $derived.by(() => {
    const had = Boolean(dir.verifiedBy);
    if (verifiedToggle && !had) return 'verify';
    if (!verifiedToggle && had) return 'clear';
    return 'unchanged';
  });

  const filteredRecords = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return dir.records;
    return dir.records.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
  });

  function slugify(input: string): string {
    return input
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function openNewModal() {
    editId = '';
    recName = '';
    recAcronym = '';
    recScope = 'university-wide';
    recCategory = '';
    recCollegeAbbr = '';
    recCollegeName = '';
    recCampus = dir.slug === 'bulsu-offices' ? 'Main Campus' : 'Malolos';
    recLocation = '';
    recExamType = 'non-board';
    recMinGwa = '85%';
    recIsNew = false;
    recEmails = '';
    recPhone = '';
    recordLinks = [];
    recAliases = '';
    recDetails = '';
    modalOpen = true;
  }

  function openEditModal(rec: (typeof dir.records)[number]) {
    editId = rec.id;
    recName = rec.name;
    recAliases = (rec.aliases ?? []).join(', ');
    recordLinks = 'links' in rec ? structuredClone(rec.links) : [];
    if (dir.slug === 'student-organizations' && 'scope' in rec) {
      recAcronym = rec.acronym ?? '';
      recScope = rec.scope;
      recCategory = rec.category ?? '';
      recCollegeAbbr = rec.college?.abbr ?? '';
      recCollegeName = rec.college?.name ?? '';
    } else if (dir.slug === 'bulsu-programs' && 'examType' in rec) {
      recCampus = rec.campus;
      recCollegeAbbr = rec.college?.abbr ?? '';
      recCollegeName = rec.college?.name ?? '';
      recExamType = rec.examType;
      recMinGwa = rec.minGwa;
      recIsNew = rec.isNew;
    } else if (dir.slug === 'bulsu-offices' && 'location' in rec) {
      recCampus = rec.campus;
      recLocation = rec.location;
      recEmails = rec.emails.join('; ');
      recPhone = rec.phone ?? '';
    } else if ('details' in rec || 'category' in rec) {
      recCategory = ('category' in rec ? rec.category : '') ?? '';
      recDetails = ('details' in rec ? rec.details : '') ?? '';
    }
    modalOpen = true;
  }

  onMount(() => {
    const record = dir.records.find((item) => item.id === page.url.searchParams.get('record'));
    if (record) openEditModal(record);
  });

  const recordJsonPayload = $derived.by(() => {
    const id = editId || slugify(recCampus ? `${recCampus}-${recName}` : recName) || `rec-${Date.now()}`;
    const aliases = recAliases
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (dir.slug === 'student-organizations') {
      return JSON.stringify({
        id,
        name: recName.trim(),
        ...(recAcronym.trim() ? { acronym: recAcronym.trim() } : {}),
        scope: recScope,
        ...(recScope === 'university-wide' && recCategory.trim() ? { category: recCategory.trim() } : {}),
        ...(recScope === 'college-based' && recCollegeAbbr.trim() && recCollegeName.trim()
          ? { college: { abbr: recCollegeAbbr.trim(), name: recCollegeName.trim() } }
          : {}),
        links: recordLinks.filter((item) => item.label.trim() && item.url.trim()),
        aliases,
      });
    }

    if (dir.slug === 'bulsu-programs') {
      return JSON.stringify({
        id,
        name: recName.trim(),
        campus: recCampus.trim(),
        ...(recCollegeAbbr.trim() && recCollegeName.trim()
          ? { college: { abbr: recCollegeAbbr.trim(), name: recCollegeName.trim() } }
          : {}),
        examType: recExamType,
        minGwa: recMinGwa.trim(),
        isNew: recIsNew,
        aliases,
      });
    }

    if (dir.slug === 'bulsu-offices') {
      return JSON.stringify({
        id,
        name: recName.trim(),
        campus: recCampus.trim(),
        location: recLocation.trim(),
        emails: recEmails
          .split(';')
          .map((s) => s.trim())
          .filter(Boolean),
        ...(recPhone.trim() ? { phone: recPhone.trim() } : {}),
        links: recordLinks.filter((item) => item.label.trim() && item.url.trim()),
        aliases,
      });
    }

    return JSON.stringify({
      id,
      name: recName.trim(),
      ...(recCategory.trim() ? { category: recCategory.trim() } : {}),
      ...(recDetails.trim() ? { details: recDetails.trim() } : {}),
      links: recordLinks.filter((item) => item.label.trim() && item.url.trim()),
      aliases,
    });
  });
</script>

<div class="space-y-6">
  <header class="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
    <div class="flex items-center gap-3">
      <a href="/admin/directories" class="text-sm font-medium text-ink-secondary hover:text-brand-crimson">
        ← Directories
      </a>
      <h1 class="font-heading text-xl font-bold text-ink-primary">{dir.title}</h1>
    </div>
    <a
      href={`/directories/${dir.slug}`}
      target="_blank"
      rel="noopener noreferrer"
      class="inline-flex h-9 items-center rounded-lg border border-border-subtle px-3 text-xs font-medium text-ink-secondary hover:border-brand-crimson hover:text-brand-crimson"
    >
      View public
    </a>
  </header>

  {#if form?.error}
    <p role="alert" class="rounded-lg border border-brand-crimson/30 bg-brand-crimson-wash px-4 py-2 text-sm text-brand-crimson">
      {form.error}
    </p>
  {/if}
  {#if form?.savedCollection || form?.savedRecord || form?.deletedRecord}
    <p role="status" class="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-700 [.dark_&]:text-emerald-300">
      Changes saved.
    </p>
  {/if}

  <form method="POST" action="?/saveCollection" use:enhance class="rounded-xl border border-border-subtle bg-surface-card p-5 space-y-4">
    <input type="hidden" name="sourcesJson" value={JSON.stringify(sources.filter((s) => s.label.trim()))} />
    <input type="hidden" name="verificationAction" value={verificationAction} />

    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="font-heading text-base font-bold text-ink-primary">Collection Settings & Verification</h2>
      <div class="flex items-center gap-2">
        <span class="inline-flex rounded bg-surface-subtle px-2 py-0.5 text-xs font-semibold text-ink-primary">
          {data.freshness.score}% fresh
        </span>
        <button
          type="submit"
          formaction="?/verifyToday"
          class="cursor-pointer rounded-lg border border-brand-crimson bg-brand-crimson-wash px-3 py-1.5 text-xs font-semibold text-brand-crimson hover:bg-brand-crimson-solid hover:text-white"
        >
          Confirm updated today
        </button>
        <button
          type="submit"
          class="cursor-pointer rounded-lg bg-brand-crimson-solid px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-crimson-hover"
        >
          Save collection
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div>
        <label for="col-title" class="block text-xs font-medium text-ink-secondary">Title</label>
        <input id="col-title" name="title" type="text" bind:value={title} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
      </div>
      <div>
        <label for="col-desc" class="block text-xs font-medium text-ink-secondary">Description</label>
        <input id="col-desc" name="description" type="text" bind:value={description} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
      </div>
      <div>
        <label for="col-updated" class="block text-xs font-medium text-ink-secondary">Last Updated</label>
        <input id="col-updated" name="updatedDate" type="date" bind:value={updatedDate} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
      </div>
    </div>

    {#if data.verifierName}
      <label class="inline-flex cursor-pointer items-center gap-2 text-xs text-ink-secondary">
        <input type="checkbox" bind:checked={verifiedToggle} class="h-4 w-4 accent-brand-crimson" />
        <span>Show <strong class="text-ink-primary">Verified by {data.verifierName}</strong> on directory</span>
      </label>
    {/if}
  </form>

  <div><AdminRelationshipLink domain="directory" id={dir.slug} /></div>
  <section class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-1 items-center gap-3">
        <h2 class="font-heading text-base font-bold text-ink-primary">
          Records ({filteredRecords.length})
        </h2>
        <input
          type="search"
          bind:value={query}
          placeholder="Search records..."
          class="h-9 w-full max-w-xs rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-ink-primary placeholder:text-ink-muted"
        />
      </div>
      <button
        type="button"
        onclick={openNewModal}
        class="cursor-pointer rounded-lg bg-brand-crimson-solid px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-crimson-hover"
      >
        + Add Record
      </button>
    </div>

    <div class="overflow-hidden rounded-xl border border-border-subtle bg-surface-card">
      <table class="w-full text-left text-sm">
        <thead class="border-b border-border-subtle bg-surface-subtle text-xs uppercase text-ink-muted">
          <tr>
            <th class="px-4 py-2.5">Name</th>
            <th class="px-4 py-2.5">Details</th>
            <th class="px-4 py-2.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border-subtle">
          {#each filteredRecords as rec (rec.id)}
            <tr>
              <td class="px-4 py-2.5 font-medium text-ink-primary">
                {rec.name}
                {#if 'acronym' in rec && rec.acronym}
                  <span class="ml-1 text-xs text-ink-muted">({rec.acronym})</span>
                {/if}
              </td>
              <td class="px-4 py-2.5 text-xs text-ink-secondary">
                {#if 'scope' in rec}
                  {rec.scope === 'university-wide' ? `University-wide · ${rec.category ?? ''}` : `${rec.college?.abbr ?? ''}`}
                {:else if 'examType' in rec}
                  {rec.campus}{rec.college ? ` · ${rec.college.abbr}` : ''} · {rec.examType === 'board' ? 'Board' : 'Non-Board'} ({rec.minGwa})
                {:else if 'location' in rec}
                  {rec.campus} · {rec.location}
                {:else}
                  {[('category' in rec ? rec.category : ''), ('details' in rec ? rec.details : '')].filter(Boolean).join(' · ') || '—'}
                {/if}
              </td>
              <td class="whitespace-nowrap px-4 py-2.5 text-right">
                <div class="inline-flex flex-wrap items-center gap-2">
                  <AdminRelationshipLink domain="directory" id={`${dir.slug}:${rec.id}`} label="Relationships" />
                  <button
                    type="button"
                    onclick={() => openEditModal(rec)}
                    class="cursor-pointer rounded border border-border-subtle px-2.5 py-1 text-xs font-medium text-ink-secondary hover:border-brand-crimson hover:text-brand-crimson"
                  >
                    Edit
                  </button>
                  <form
                    method="POST"
                    action="?/deleteRecord"
                    use:enhance={async ({ cancel }) => {
                      if (!await confirmResourceRemoval({ domain: 'directory', id: `${dir.slug}:${rec.id}` })) cancel();
                    }}
                  >
                    <input type="hidden" name="recordId" value={rec.id} />
                    <button
                      type="submit"
                      class="cursor-pointer rounded border border-border-subtle px-2.5 py-1 text-xs font-medium text-brand-crimson hover:bg-brand-crimson-wash"
                    >
                      Delete
                    </button>
                  </form>
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>
</div>

{#if modalOpen}
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="record-modal-title">
    <form
      method="POST"
      action="?/saveRecord"
      use:enhance={async ({ cancel }) => {
        const previous = dir.records.find((record) => record.id === editId);
        if (dir.slug === 'bulsu-offices' && previous && 'campus' in previous && recCampus !== previous.campus) {
          if (!await confirmApplicabilityChange({ domain: 'directory', id: `${dir.slug}:${previous.id}` })) {
            cancel();
            return;
          }
        }
        return async ({ update, result }) => {
          await update();
          if (result.type === 'success') modalOpen = false;
        };
      }}
      class="max-h-[90dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-xl border border-border-subtle bg-surface-card p-5 shadow-xl"
    >
      {#if editId}<AdminRelationshipLink domain="directory" id={`${dir.slug}:${editId}`} />{/if}
      <input type="hidden" name="recordJson" value={recordJsonPayload} />
      <div class="flex items-center justify-between">
        <h3 id="record-modal-title" class="font-heading text-base font-bold text-ink-primary">
          {editId ? 'Edit Record' : 'Add Record'}
        </h3>
        <button type="button" onclick={() => (modalOpen = false)} class="cursor-pointer text-sm text-ink-muted hover:text-ink-primary">✕</button>
      </div>

      <div class="space-y-3">
        <div>
          <label for="rec-name" class="block text-xs font-medium text-ink-secondary">Name</label>
          <input id="rec-name" type="text" bind:value={recName} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
        </div>

        {#if dir.slug === 'student-organizations'}
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="rec-acronym" class="block text-xs font-medium text-ink-secondary">Acronym</label>
              <input id="rec-acronym" type="text" bind:value={recAcronym} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
            <div>
              <label for="rec-scope" class="block text-xs font-medium text-ink-secondary">Scope</label>
              <select id="rec-scope" bind:value={recScope} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary">
                <option value="university-wide">University-wide</option>
                <option value="college-based">College-based</option>
              </select>
            </div>
          </div>
          {#if recScope === 'university-wide'}
            <div>
              <label for="rec-cat" class="block text-xs font-medium text-ink-secondary">Category</label>
              <input id="rec-cat" type="text" bind:value={recCategory} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
          {:else}
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="rec-col-abbr" class="block text-xs font-medium text-ink-secondary">College Abbr</label>
                <input id="rec-col-abbr" type="text" bind:value={recCollegeAbbr} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
              </div>
              <div>
                <label for="rec-col-name" class="block text-xs font-medium text-ink-secondary">College Name</label>
                <input id="rec-col-name" type="text" bind:value={recCollegeName} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
              </div>
            </div>
          {/if}
        {:else if dir.slug === 'bulsu-programs'}
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="prog-campus" class="block text-xs font-medium text-ink-secondary">Campus</label>
              <input id="prog-campus" type="text" bind:value={recCampus} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
            <div>
              <label for="prog-exam" class="block text-xs font-medium text-ink-secondary">Exam Type</label>
              <select id="prog-exam" bind:value={recExamType} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary">
                <option value="board">Board</option>
                <option value="non-board">Non-Board</option>
              </select>
            </div>
            <div>
              <label for="prog-gwa" class="block text-xs font-medium text-ink-secondary">Min. GWA</label>
              <input id="prog-gwa" type="text" bind:value={recMinGwa} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
            <label class="flex items-center gap-2 pt-5 text-xs text-ink-primary">
              <input type="checkbox" bind:checked={recIsNew} class="h-4 w-4 accent-brand-crimson" />
              <span>New Program</span>
            </label>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="prog-col-abbr" class="block text-xs font-medium text-ink-secondary">College Abbr (optional)</label>
              <input id="prog-col-abbr" type="text" bind:value={recCollegeAbbr} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
            <div>
              <label for="prog-col-name" class="block text-xs font-medium text-ink-secondary">College Name (optional)</label>
              <input id="prog-col-name" type="text" bind:value={recCollegeName} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
          </div>
        {:else if dir.slug === 'bulsu-offices'}
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="off-campus" class="block text-xs font-medium text-ink-secondary">Campus</label>
              <input id="off-campus" type="text" bind:value={recCampus} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
            <div>
              <label for="off-phone" class="block text-xs font-medium text-ink-secondary">Phone</label>
              <input id="off-phone" type="text" bind:value={recPhone} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
            </div>
          </div>
          <div>
            <label for="off-loc" class="block text-xs font-medium text-ink-secondary">Location</label>
            <input id="off-loc" type="text" bind:value={recLocation} required class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
          </div>
          <div>
            <label for="off-emails" class="block text-xs font-medium text-ink-secondary">Emails (semicolon-separated)</label>
            <input id="off-emails" type="text" bind:value={recEmails} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
          </div>
        {:else}
          <div>
            <label for="cust-cat" class="block text-xs font-medium text-ink-secondary">Category / Group (optional)</label>
            <input id="cust-cat" type="text" bind:value={recCategory} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
          </div>
          <div>
            <label for="cust-details" class="block text-xs font-medium text-ink-secondary">Details (optional)</label>
            <input id="cust-details" type="text" bind:value={recDetails} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
          </div>
        {/if}

        {#if dir.slug !== 'bulsu-programs'}
          <fieldset class="space-y-2">
            <legend class="text-xs font-medium text-ink-secondary">Record links</legend>
            {#each recordLinks as item, index (index)}
              <div class="grid gap-1 rounded border border-border-subtle p-2 sm:grid-cols-2">
                <input aria-label="Link label" placeholder="Label" bind:value={item.label} class="min-w-0 rounded border border-border-strong bg-canvas-paper px-2 py-1 text-xs" />
                <input aria-label="Link URL" placeholder="URL" type="url" bind:value={item.url} class="min-w-0 rounded border border-border-strong bg-canvas-paper px-2 py-1 text-xs" />
                <select aria-label="Link type" bind:value={item.kind} class="rounded border border-border-strong bg-canvas-paper px-2 py-1 text-xs">
                  <option value="facebook">Facebook</option>
                  <option value="website">Website</option>
                  <option value="email">Email</option>
                  <option value="phone">Phone</option>
                  <option value="other">Other</option>
                </select>
                <button type="button" class="text-xs text-brand-crimson" onclick={() => { recordLinks = recordLinks.filter((_, itemIndex) => itemIndex !== index); }}>Remove link</button>
              </div>
            {/each}
            <button type="button" class="text-xs font-medium text-brand-crimson" onclick={() => { recordLinks = [...recordLinks, { label: '', url: '', kind: 'website' }]; }}>Add link</button>
          </fieldset>
        {/if}

        <div>
          <label for="rec-aliases" class="block text-xs font-medium text-ink-secondary">Aliases (comma-separated)</label>
          <input id="rec-aliases" type="text" bind:value={recAliases} class="mt-1 h-9 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary" />
        </div>
      </div>

      <div class="flex justify-end gap-2 pt-2">
        <button type="button" onclick={() => (modalOpen = false)} class="cursor-pointer rounded-lg border border-border-subtle px-3.5 py-2 text-xs font-medium text-ink-secondary">Cancel</button>
        <button type="submit" class="cursor-pointer rounded-lg bg-brand-crimson-solid px-4 py-2 text-xs font-semibold text-white hover:bg-brand-crimson-hover">Save</button>
      </div>
    </form>
  </div>
{/if}
