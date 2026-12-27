<script lang="ts">
  import { Tabs } from 'bits-ui';
  import AdminSelect from '#lib/components/admin/AdminSelect.svelte';
  import type { PageProps } from './$types';
  import SeoHead from '#lib/components/SeoHead.svelte';
  import { copyText } from '#lib/copy-text';

  const { data }: PageProps = $props();

  const canonicalUrl = $derived(new URL('/api', data.siteOrigin).href);
  const ogImageUrl = $derived(new URL('/og-image.png', data.siteOrigin).href);
  const origin = $derived(data.baseOrigin.replace(/\/+$/, ''));
  const apiBase = $derived(`${origin}/api/v1`);

  type ExplorerDomain = 'directories' | 'map' | 'calendar';
  type SnippetLang = 'js' | 'curl' | 'python';

  // Interactive explorer state
  let explorerEl: HTMLElement | undefined = $state();
  let domain = $state<ExplorerDomain>('directories');
  let selectedDirectory = $state('');
  let selectedCampus = $state('main');
  let calendarCategory = $state('');
  let calendarMonth = $state('');
  let queryText = $state('');
  let limitText = $state<string | number | null>('5');
  let snippetLang = $state<SnippetLang>('js');
  let referenceTab = $state<ExplorerDomain>('directories');

  let responseStatus = $state<number | null>(null);
  let responseMs = $state<number | null>(null);
  let responseBody = $state<string>('');
  let responseError = $state<string>('');
  let isFetching = $state(false);

  let copiedKey = $state<string | null>(null);
  let resetTimer: number | undefined;

  const activeDirectorySlug = $derived(selectedDirectory || data.directories[0]?.slug || 'bulsu-programs-ay-2027-2028');
  const directoryOptions = $derived(
    Object.fromEntries(data.directories.map((dir) => [dir.slug, dir.title])),
  );
  const campusOptions = $derived(
    Object.fromEntries(data.campuses.map((c) => [c.id, c.name])),
  );
  const calendarCategoryOptions: Record<string, string> = {
    '': 'All categories',
    holiday: 'Holidays',
    undergraduate: 'Undergraduate',
    'graduate-school': 'Graduate School',
    'laboratory-high-school': 'Laboratory High School',
    'college-of-law': 'College of Law',
    'college-of-medicine': 'College of Medicine',
  };

  const explorerPath = $derived.by(() => {
    const params = new URLSearchParams();
    if (domain === 'directories') {
      if (queryText.trim()) params.set('q', queryText.trim());
      const limitStr = String(limitText ?? '').trim();
      if (limitStr) params.set('limit', limitStr);
      const qs = params.toString();
      return `/api/v1/directories/${encodeURIComponent(activeDirectorySlug)}${qs ? `?${qs}` : ''}`;
    }
    if (domain === 'map') {
      if (selectedCampus && selectedCampus !== 'main') params.set('campus', selectedCampus);
      if (queryText.trim()) params.set('q', queryText.trim());
      const qs = params.toString();
      return `/api/v1/map${qs ? `?${qs}` : ''}`;
    }
    if (calendarCategory) params.set('category', calendarCategory);
    if (calendarMonth.trim()) params.set('month', calendarMonth.trim());
    if (queryText.trim()) params.set('q', queryText.trim());
    const qs = params.toString();
    return `/api/v1/calendar${qs ? `?${qs}` : ''}`;
  });

  const explorerFullUrl = $derived(`${origin}${explorerPath}`);

  const activeSnippet = $derived.by(() => {
    if (snippetLang === 'curl') {
      return `curl "${explorerFullUrl}"`;
    }
    if (snippetLang === 'python') {
      return `import requests\n\nres = requests.get("${explorerFullUrl}")\ndata = res.json()\nprint(data)`;
    }
    return `const res = await fetch("${explorerFullUrl}");\nconst data = await res.json();\nconsole.log(data);`;
  });

  async function copy(key: string, text: string) {
    const ok = await copyText(text);
    if (!ok) return;
    copiedKey = key;
    window.clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => {
      copiedKey = null;
    }, 1800);
  }

  async function runExplorer(pathOverride?: string) {
    const targetPath = pathOverride ?? explorerPath;
    isFetching = true;
    responseError = '';
    const started = performance.now();
    try {
      const res = await fetch(targetPath);
      const elapsed = Math.round(performance.now() - started);
      responseStatus = res.status;
      responseMs = elapsed;
      const json = await res.json();
      const formatted = JSON.stringify(json, null, 2);
      responseBody =
        formatted.length > 14000
          ? `${formatted.slice(0, 14000)}\n\n... (truncated for preview; open raw JSON to view the full response)`
          : formatted;
    } catch (err) {
      responseStatus = null;
      responseMs = null;
      responseBody = '';
      responseError = err instanceof Error ? err.message : 'Request failed.';
    } finally {
      isFetching = false;
    }
  }

  function loadInExplorer(config: {
    domain: ExplorerDomain;
    directory?: string;
    campus?: string;
    category?: string;
    month?: string;
    q?: string;
    limit?: string;
  }) {
    domain = config.domain;
    if (config.directory !== undefined) selectedDirectory = config.directory;
    if (config.campus !== undefined) selectedCampus = config.campus;
    calendarCategory = config.category ?? '';
    calendarMonth = config.month ?? '';
    queryText = config.q ?? '';
    limitText = config.limit ?? '5';
    explorerEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    void runExplorer();
  }

  $effect(() => () => window.clearTimeout(resetTimer));

  const recipes = [
    {
      id: 'board-programs',
      title: 'List Board-exam programs in Malolos',
      description: 'Filter undergraduate programs by campus and exam type.',
      path: '/api/v1/directories/bulsu-programs-ay-2027-2028?campus=Malolos&exam=Board&limit=5',
      action: () =>
        loadInExplorer({
          domain: 'directories',
          directory: 'bulsu-programs-ay-2027-2028',
          q: 'Malolos',
          limit: '5',
        }),
    },
    {
      id: 'find-office',
      title: 'Find which building houses an office',
      description: 'Search Main Campus buildings, colleges, and indoor rooms.',
      path: '/api/v1/map?q=Registrar',
      action: () => loadInExplorer({ domain: 'map', campus: 'main', q: 'Registrar' }),
    },
    {
      id: 'holidays',
      title: 'Fetch BulSU holidays for a bot',
      description: 'Pull official holiday dates from the academic calendar.',
      path: '/api/v1/calendar?category=holiday',
      action: () => loadInExplorer({ domain: 'calendar', category: 'holiday' }),
    },
    {
      id: 'satellite-map',
      title: 'Load a satellite campus map',
      description: 'Fetch Bustos, Sarmiento, Meneses, Hagonoy, or San Rafael geometry.',
      path: '/api/v1/map?campus=bustos',
      action: () => loadInExplorer({ domain: 'map', campus: 'bustos' }),
    },
  ] as const;

  const attributionText =
    'Data from Geary (https://geary.bulsu.tools), licensed under CC BY 4.0. Campus map geometry © OpenStreetMap contributors (ODbL 1.0).';
</script>

<SeoHead
  title="Geary API - Open BulSU Data"
  description="Free, read-only BulSU data for student apps, bots, and projects. Explore live JSON endpoints for directories, campus maps, and the academic calendar."
  {canonicalUrl}
  {ogImageUrl}
  jsonLd={data.jsonLd}
/>

<div class="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
  <!-- 1. Hero + 4-fact strip -->
  <header class="border-b border-border-subtle pb-8">
    <p class="text-xs font-semibold uppercase tracking-wider text-brand-crimson">Open BulSU Data · v1</p>
    <h1 class="mt-2 font-heading text-3xl font-extrabold tracking-tight text-ink-primary sm:text-4xl">
      Geary API
    </h1>
    <p class="mt-3 max-w-2xl text-pretty text-base leading-relaxed text-ink-secondary sm:text-lg">
      Free, read-only BulSU data for your apps, Discord bots, and capstone projects. No sign-up or API key needed. Call it straight from the browser or any backend.
    </p>

    <div class="mt-6 flex flex-wrap items-center gap-2 rounded-xl border border-border-subtle bg-surface-card p-3">
      <span class="rounded-md bg-brand-crimson-wash px-2 py-1 text-xs font-semibold text-brand-crimson">BASE URL</span>
      <code class="min-w-0 flex-1 break-all font-mono text-sm text-ink-primary">{apiBase}</code>
      <button
        type="button"
        onclick={() => void copy('base', apiBase)}
        class="inline-flex cursor-pointer items-center rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-semibold text-ink-primary transition-colors hover:border-brand-crimson hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
      >
        {copiedKey === 'base' ? 'Copied' : 'Copy'}
      </button>
    </div>

    <ul class="mt-4 flex flex-wrap gap-2 text-xs font-medium text-ink-secondary">
      <li class="rounded-full border border-border-subtle bg-surface-card px-3 py-1">No API key</li>
      <li class="rounded-full border border-border-subtle bg-surface-card px-3 py-1">Works in the browser (open CORS)</li>
      <li class="rounded-full border border-border-subtle bg-surface-card px-3 py-1">Plain JSON</li>
      <li class="rounded-full border border-border-subtle bg-surface-card px-3 py-1">Free to use</li>
    </ul>
  </header>

  <div class="mt-10 space-y-14">
    <!-- 2. Interactive "Try it live" Explorer -->
    <section bind:this={explorerEl} aria-labelledby="explorer-heading" class="scroll-mt-20">
      <div class="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="explorer-heading" class="font-heading text-xl font-bold text-ink-primary">Try it live</h2>
          <p class="mt-1 text-sm text-ink-secondary">
            Pick a dataset, tweak a filter, and run a real request right here.
          </p>
        </div>
      </div>

      <div class="mt-4 overflow-hidden rounded-2xl border border-border-subtle bg-surface-card shadow-xs">
        <!-- Domain selector + params -->
        <div class="space-y-4 border-b border-border-subtle p-4 sm:p-5">
          <div role="group" aria-label="Dataset" class="flex flex-wrap gap-1.5">
            {#each [
              { id: 'directories', label: 'Directories' },
              { id: 'map', label: 'Campus Map' },
              { id: 'calendar', label: 'Academic Calendar' },
            ] as opt (opt.id)}
              <button
                type="button"
                aria-pressed={domain === opt.id}
                onclick={() => {
                  domain = opt.id as ExplorerDomain;
                  queryText = '';
                  calendarCategory = '';
                  calendarMonth = '';
                }}
                class={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-crimson ${
                  domain === opt.id
                    ? 'border-brand-crimson bg-brand-crimson-wash text-brand-crimson'
                    : 'border-border-subtle bg-canvas-paper text-ink-secondary hover:border-border-strong hover:text-ink-primary'
                }`}
              >
                {opt.label}
              </button>
            {/each}
          </div>

          <div class="grid gap-3 sm:grid-cols-3">
            {#if domain === 'directories'}
              <div class="block text-xs font-medium text-ink-secondary">
                <span class="mb-1 block">Directory</span>
                <AdminSelect
                  label="Directory"
                  value={activeDirectorySlug}
                  options={directoryOptions}
                  onChange={(next) => (selectedDirectory = next)}
                  class="h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
                />
              </div>
              <label class="block text-xs font-medium text-ink-secondary">
                <span>Search (<code class="font-mono">q</code>)</span>
                <input
                  type="text"
                  bind:value={queryText}
                  placeholder="e.g. Architecture, CICT"
                  class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary placeholder:text-ink-secondary/60 focus:border-brand-crimson focus:outline-none"
                />
              </label>
              <label class="block text-xs font-medium text-ink-secondary">
                <span>Limit (<code class="font-mono">1–500</code>)</span>
                <input
                  type="number"
                  min="1"
                  max="500"
                  bind:value={limitText}
                  class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary focus:border-brand-crimson focus:outline-none"
                />
              </label>
            {:else if domain === 'map'}
              <div class="block text-xs font-medium text-ink-secondary">
                <span class="mb-1 block">Campus</span>
                <AdminSelect
                  label="Campus"
                  value={selectedCampus}
                  options={campusOptions}
                  onChange={(next) => (selectedCampus = next)}
                  class="h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
                />
              </div>
              <label class="block text-xs font-medium text-ink-secondary sm:col-span-2">
                <span>Search (<code class="font-mono">q</code>)</span>
                <input
                  type="text"
                  bind:value={queryText}
                  placeholder="e.g. Registrar, CICT, Library"
                  class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary placeholder:text-ink-secondary/60 focus:border-brand-crimson focus:outline-none"
                />
              </label>
            {:else}
              <div class="block text-xs font-medium text-ink-secondary">
                <span class="mb-1 block">Category</span>
                <AdminSelect
                  label="Category"
                  value={calendarCategory}
                  options={calendarCategoryOptions}
                  onChange={(next) => (calendarCategory = next)}
                  class="h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary"
                />
              </div>
              <label class="block text-xs font-medium text-ink-secondary">
                <span>Month (<code class="font-mono">YYYY-MM</code>)</span>
                <input
                  type="text"
                  bind:value={calendarMonth}
                  placeholder="e.g. 2026-12"
                  class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary placeholder:text-ink-secondary/60 focus:border-brand-crimson focus:outline-none"
                />
              </label>
              <label class="block text-xs font-medium text-ink-secondary">
                <span>Search (<code class="font-mono">q</code>)</span>
                <input
                  type="text"
                  bind:value={queryText}
                  placeholder="e.g. Midterm, Enrollment"
                  class="mt-1 h-10 w-full rounded-lg border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary placeholder:text-ink-secondary/60 focus:border-brand-crimson focus:outline-none"
                />
              </label>
            {/if}
          </div>

          <!-- Request URL bar -->
          <div class="flex flex-wrap items-center gap-2 rounded-xl border border-border-subtle bg-canvas-paper p-2.5">
            <span class="rounded bg-brand-crimson-wash px-2 py-0.5 font-mono text-xs font-bold text-brand-crimson">GET</span>
            <code class="min-w-0 flex-1 break-all font-mono text-xs text-ink-primary sm:text-sm">{explorerPath}</code>
            <div class="flex items-center gap-1.5">
              <a
                href={explorerPath}
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex h-9 items-center rounded-lg border border-border-subtle px-2.5 text-xs font-medium text-ink-secondary transition-colors hover:border-brand-crimson hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
              >
                Raw ↗
              </a>
              <button
                type="button"
                disabled={isFetching}
                onclick={() => void runExplorer()}
                class="inline-flex h-9 cursor-pointer items-center rounded-lg bg-brand-crimson-solid px-3.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-brand-crimson"
              >
                {isFetching ? 'Running…' : 'Send request'}
              </button>
            </div>
          </div>
        </div>

        <!-- Snippet + Response side-by-side on desktop -->
        <div class="grid grid-cols-1 divide-y divide-border-subtle lg:grid-cols-2 lg:divide-x lg:divide-y-0">
          <!-- Code snippet -->
          <div class="flex flex-col">
            <Tabs.Root value={snippetLang} onValueChange={(v) => (snippetLang = v as SnippetLang)}>
              <div class="flex items-center justify-between border-b border-border-subtle px-4 py-2">
                <Tabs.List class="flex items-center gap-1">
                  {#each [
                    { value: 'js', label: 'JavaScript' },
                    { value: 'curl', label: 'cURL' },
                    { value: 'python', label: 'Python' },
                  ] as tab (tab.value)}
                    <Tabs.Trigger
                      value={tab.value}
                      class="cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold text-ink-secondary transition-colors hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson data-[state=active]:bg-brand-crimson-wash data-[state=active]:text-brand-crimson"
                    >
                      {tab.label}
                    </Tabs.Trigger>
                  {/each}
                </Tabs.List>
                <button
                  type="button"
                  onclick={() => void copy('snippet', activeSnippet)}
                  class="cursor-pointer rounded px-2 py-1 text-xs font-medium text-ink-secondary hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
                >
                  {copiedKey === 'snippet' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </Tabs.Root>
            <pre class="flex-1 overflow-x-auto p-4 font-mono text-xs leading-relaxed text-ink-primary"><code>{activeSnippet}</code></pre>
          </div>

          <!-- Live response -->
          <div class="flex flex-col bg-canvas-paper/50">
            <div class="flex items-center justify-between border-b border-border-subtle px-4 py-2 text-xs">
              <span class="font-semibold text-ink-secondary">Response</span>
              {#if responseStatus !== null}
                <span class="flex items-center gap-2 font-mono">
                  <span class={responseStatus < 400 ? 'font-bold text-ink-primary' : 'font-bold text-brand-crimson'}>
                    HTTP {responseStatus}
                  </span>
                  {#if responseMs !== null}
                    <span class="text-ink-secondary">{responseMs} ms</span>
                  {/if}
                </span>
              {/if}
            </div>
            {#if responseError}
              <p role="alert" class="p-4 text-xs text-brand-crimson">{responseError}</p>
            {:else if responseBody}
              <pre class="max-h-72 overflow-auto p-4 font-mono text-xs leading-relaxed text-ink-primary"><code>{responseBody}</code></pre>
            {:else}
              <div class="flex flex-1 items-center justify-center p-8 text-center text-xs text-ink-secondary">
                Click <strong class="mx-1 font-semibold text-ink-primary">Send request</strong> to inspect live JSON.
              </div>
            {/if}
          </div>
        </div>
      </div>
    </section>

    <!-- 3. Common things to build (Recipes) -->
    <section aria-labelledby="recipes-heading">
      <h2 id="recipes-heading" class="font-heading text-xl font-bold text-ink-primary">Common things to build</h2>
      <p class="mt-1 text-sm text-ink-secondary">
        Click any recipe to load it straight into the explorer above.
      </p>

      <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {#each recipes as recipe (recipe.id)}
          <div class="flex flex-col justify-between gap-3 rounded-xl border border-border-subtle bg-surface-card p-4">
            <div>
              <h3 class="font-heading text-sm font-bold text-ink-primary">{recipe.title}</h3>
              <p class="mt-1 text-xs text-ink-secondary">{recipe.description}</p>
              <code class="mt-2.5 block wrap-anywhere rounded-md bg-canvas-paper px-2.5 py-1.5 font-mono text-xs text-ink-primary">{recipe.path}</code>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onclick={recipe.action}
                class="inline-flex cursor-pointer items-center rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-semibold text-ink-primary transition-colors hover:border-brand-crimson hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
              >
                Load in explorer
              </button>
              <button
                type="button"
                onclick={() => void copy(recipe.id, `${origin}${recipe.path}`)}
                class="inline-flex cursor-pointer items-center rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
              >
                {copiedKey === recipe.id ? 'Copied URL' : 'Copy URL'}
              </button>
            </div>
          </div>
        {/each}
      </div>
    </section>

    <!-- 4. Live dataset cheat sheet -->
    <section aria-labelledby="datasets-heading" class="space-y-6">
      <div>
        <h2 id="datasets-heading" class="font-heading text-xl font-bold text-ink-primary">Available datasets</h2>
        <p class="mt-1 text-sm text-ink-secondary">
          Generated live from Geary's database, so you don't need to guess valid slugs or filter keys.
        </p>
      </div>

      {#if data.directories.length > 0}
        <div>
          <h3 class="text-sm font-semibold text-ink-primary">Directories ({data.directories.length})</h3>
          <div class="mt-2.5 grid gap-3 sm:grid-cols-2">
            {#each data.directories as dir (dir.slug)}
              <div class="flex flex-col justify-between gap-3 rounded-xl border border-border-subtle bg-surface-card p-4">
                <div>
                  <div class="flex items-start justify-between gap-2">
                    <p class="font-heading text-sm font-bold text-ink-primary">{dir.title}</p>
                    <span class="shrink-0 rounded-full bg-surface-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary">
                      {dir.entryCount} entries
                    </span>
                  </div>
                  <p class="mt-1 font-mono text-xs text-ink-secondary">{dir.slug}</p>
                  {#if dir.filterableFields.length > 0}
                    <p class="mt-2 text-xs text-ink-secondary">
                      Filters: <span class="font-mono text-ink-primary">{dir.filterableFields.join(', ')}</span>
                    </p>
                  {/if}
                </div>
                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    onclick={() => loadInExplorer({ domain: 'directories', directory: dir.slug, limit: '5' })}
                    class="cursor-pointer rounded-lg border border-border-subtle px-2.5 py-1 text-xs font-semibold text-ink-primary transition-colors hover:border-brand-crimson hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
                  >
                    Try in explorer
                  </button>
                  <a
                    href={dir.links.self}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="rounded-lg px-2 py-1 text-xs font-medium text-ink-secondary transition-colors hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
                  >
                    Open JSON ↗
                  </a>
                </div>
              </div>
            {/each}
          </div>
        </div>
      {/if}

      {#if data.campuses.length > 0}
        <div>
          <h3 class="text-sm font-semibold text-ink-primary">Campuses ({data.campuses.length})</h3>
          <div class="mt-2.5 flex flex-wrap gap-2">
            {#each data.campuses as campus (campus.id)}
              <button
                type="button"
                onclick={() => loadInExplorer({ domain: 'map', campus: campus.id })}
                class="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-subtle bg-surface-card px-3 py-1.5 text-xs font-medium text-ink-primary transition-colors hover:border-brand-crimson hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
              >
                <span>{campus.name}</span>
                <code class="font-mono text-ink-secondary">{campus.id}</code>
              </button>
            {/each}
          </div>
        </div>
      {/if}
    </section>

    <!-- 5. Compact tabbed endpoint reference -->
    <section aria-labelledby="reference-heading">
      <h2 id="reference-heading" class="font-heading text-xl font-bold text-ink-primary">Endpoint reference</h2>
      <p class="mt-1 text-sm text-ink-secondary">
        Query parameters and response shapes by resource.
      </p>

      <Tabs.Root value={referenceTab} onValueChange={(v) => (referenceTab = v as ExplorerDomain)} class="mt-4">
        <Tabs.List class="inline-flex rounded-xl border border-border-subtle bg-surface-card p-1">
          {#each [
            { value: 'directories', label: 'Directories' },
            { value: 'map', label: 'Campus Map' },
            { value: 'calendar', label: 'Calendar' },
          ] as tab (tab.value)}
            <Tabs.Trigger
              value={tab.value}
              class="cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-crimson data-[state=active]:bg-brand-crimson-wash data-[state=active]:text-brand-crimson"
            >
              {tab.label}
            </Tabs.Trigger>
          {/each}
        </Tabs.List>

        <Tabs.Content value="directories" class="mt-4 space-y-4">
          <div class="rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
            <ul class="space-y-2 font-mono text-xs sm:text-sm">
              <li><span class="font-bold text-brand-crimson">GET</span> /api/v1/directories <span class="font-sans text-xs text-ink-secondary">(catalog of all published directories)</span></li>
              <li><span class="font-bold text-brand-crimson">GET</span> /api/v1/directories/{'{slug}'} <span class="font-sans text-xs text-ink-secondary">(metadata, schema, and entries)</span></li>
              <li><span class="font-bold text-brand-crimson">GET</span> /api/v1/directories/{'{slug}'}/schema <span class="font-sans text-xs text-ink-secondary">(column and facet descriptor only)</span></li>
              <li><span class="font-bold text-brand-crimson">GET</span> /api/v1/directories/{'{slug}'}/entries <span class="font-sans text-xs text-ink-secondary">(paginated entries only)</span></li>
            </ul>

            <div class="mt-4 overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-border-subtle text-ink-secondary">
                  <tr>
                    <th class="py-2 pr-4 font-semibold">Param</th>
                    <th class="py-2 pr-4 font-semibold">Example</th>
                    <th class="py-2 font-semibold">What it does</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-border-subtle text-ink-primary">
                  <tr><td class="py-2 pr-4 font-mono">q</td><td class="py-2 pr-4 font-mono text-ink-secondary">?q=Nursing</td><td class="py-2">Search across name, subtitle, aliases, and text fields</td></tr>
                  <tr><td class="py-2 pr-4 font-mono">&lt;facet&gt;</td><td class="py-2 pr-4 font-mono text-ink-secondary">?campus=Malolos</td><td class="py-2">Exact match on any field with <code class="font-mono">filterable: true</code></td></tr>
                  <tr><td class="py-2 pr-4 font-mono">fields</td><td class="py-2 pr-4 font-mono text-ink-secondary">?fields=id,name,campus</td><td class="py-2">Return only the listed entry keys</td></tr>
                  <tr><td class="py-2 pr-4 font-mono">limit / offset</td><td class="py-2 pr-4 font-mono text-ink-secondary">?limit=20&amp;offset=0</td><td class="py-2">Paginate entries (<code class="font-mono">limit</code> 1–500)</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </Tabs.Content>

        <Tabs.Content value="map" class="mt-4 space-y-4">
          <div class="rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
            <ul class="space-y-2 font-mono text-xs sm:text-sm">
              <li><span class="font-bold text-brand-crimson">GET</span> /api/v1/map <span class="font-sans text-xs text-ink-secondary">(full campus geometry, gates, parks, and buildings)</span></li>
              <li><span class="font-bold text-brand-crimson">GET</span> /api/v1/map/buildings/{'{id}'} <span class="font-sans text-xs text-ink-secondary">(single building with indoor locations and colleges)</span></li>
            </ul>

            <div class="mt-4 overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-border-subtle text-ink-secondary">
                  <tr>
                    <th class="py-2 pr-4 font-semibold">Param</th>
                    <th class="py-2 pr-4 font-semibold">Example</th>
                    <th class="py-2 font-semibold">What it does</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-border-subtle text-ink-primary">
                  <tr><td class="py-2 pr-4 font-mono">campus</td><td class="py-2 pr-4 font-mono text-ink-secondary">?campus=bustos</td><td class="py-2">Select campus (<code class="font-mono">main</code>, <code class="font-mono">sarmiento</code>, <code class="font-mono">bustos</code>, <code class="font-mono">meneses</code>, <code class="font-mono">hagonoy</code>, <code class="font-mono">san-rafael</code>)</td></tr>
                  <tr><td class="py-2 pr-4 font-mono">q</td><td class="py-2 pr-4 font-mono text-ink-secondary">?q=CICT</td><td class="py-2">Filter to buildings matching the search term</td></tr>
                  <tr><td class="py-2 pr-4 font-mono">category</td><td class="py-2 pr-4 font-mono text-ink-secondary">?category=offices</td><td class="py-2">Filter by location category (<code class="font-mono">offices</code>, <code class="font-mono">classrooms</code>, <code class="font-mono">laboratories</code>, <code class="font-mono">student-services</code>, <code class="font-mono">libraries</code>, <code class="font-mono">food</code>, <code class="font-mono">events</code>)</td></tr>
                  <tr><td class="py-2 pr-4 font-mono">building</td><td class="py-2 pr-4 font-mono text-ink-secondary">?building=pimentel-hall</td><td class="py-2">Return only a specific building ID</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </Tabs.Content>

        <Tabs.Content value="calendar" class="mt-4 space-y-4">
          <div class="rounded-xl border border-border-subtle bg-surface-card p-4 sm:p-5">
            <ul class="space-y-2 font-mono text-xs sm:text-sm">
              <li><span class="font-bold text-brand-crimson">GET</span> /api/v1/calendar <span class="font-sans text-xs text-ink-secondary">(academic year metadata, categories, and events)</span></li>
            </ul>

            <div class="mt-4 overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-border-subtle text-ink-secondary">
                  <tr>
                    <th class="py-2 pr-4 font-semibold">Param</th>
                    <th class="py-2 pr-4 font-semibold">Example</th>
                    <th class="py-2 font-semibold">What it does</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-border-subtle text-ink-primary">
                  <tr><td class="py-2 pr-4 font-mono">category</td><td class="py-2 pr-4 font-mono text-ink-secondary">?category=holiday,undergraduate</td><td class="py-2">Filter by one or more categories (comma-separated or repeated)</td></tr>
                  <tr><td class="py-2 pr-4 font-mono">month</td><td class="py-2 pr-4 font-mono text-ink-secondary">?month=2026-12</td><td class="py-2">Filter to events in a specific <code class="font-mono">YYYY-MM</code> month</td></tr>
                  <tr><td class="py-2 pr-4 font-mono">q</td><td class="py-2 pr-4 font-mono text-ink-secondary">?q=midterm</td><td class="py-2">Search event titles, dates, and month labels</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </Tabs.Content>
      </Tabs.Root>
    </section>

    <!-- 6. Errors, caching & attribution -->
    <section aria-labelledby="footer-notes-heading" class="space-y-4 border-t border-border-subtle pt-8">
      <h2 id="footer-notes-heading" class="font-heading text-lg font-bold text-ink-primary">Good to know</h2>

      <div class="grid gap-4 sm:grid-cols-2">
        <div class="rounded-xl border border-border-subtle bg-surface-card p-4">
          <h3 class="text-sm font-semibold text-ink-primary">Status codes & caching</h3>
          <ul class="mt-2 space-y-1.5 text-xs text-ink-secondary">
            <li><code class="font-mono font-semibold text-ink-primary">200</code>: Success, edge-cached with weak <code class="font-mono">ETag</code>.</li>
            <li><code class="font-mono font-semibold text-ink-primary">400</code>: Invalid query parameter or unknown filter.</li>
            <li><code class="font-mono font-semibold text-ink-primary">404</code>: Unknown directory slug, campus ID, or building ID.</li>
            <li><code class="font-mono font-semibold text-ink-primary">503</code>: Temporary database issue (includes <code class="font-mono">Retry-After</code>).</li>
          </ul>
        </div>

        <div class="rounded-xl border border-border-subtle bg-surface-card p-4">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-semibold text-ink-primary">Attribution</h3>
            <button
              type="button"
              onclick={() => void copy('attribution', attributionText)}
              class="cursor-pointer rounded px-2 py-0.5 text-xs font-medium text-ink-secondary hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
            >
              {copiedKey === 'attribution' ? 'Copied' : 'Copy credit'}
            </button>
          </div>
          <p class="mt-2 text-xs leading-relaxed text-ink-secondary">
            {attributionText}
          </p>
          <p class="mt-2 text-xs text-ink-secondary">
            Spot stale data or want a new endpoint? <a href="/contribute" class="font-medium text-brand-crimson underline">Suggest an update</a> · <a href="/terms#campus-map-data" class="underline hover:text-brand-crimson">Full license terms</a>.
          </p>
        </div>
      </div>
    </section>
  </div>
</div>
