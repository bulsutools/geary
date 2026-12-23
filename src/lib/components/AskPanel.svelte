<script lang="ts">
  import { tick } from 'svelte';
  import { Popover } from 'bits-ui';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { formatArticleDate } from '#lib/articles';
  import {
    parseCitedAnswer,
    renderAskAnswerHtml,
    type AnswerSegment,
    type AskSource,
  } from '#lib/ask';

  type Phase =
    | 'idle'
    | 'loading'
    | 'asking'
    | 'answered'
    | 'not-covered'
    | 'uncited'
    | 'index-error'
    | 'api-error';

  const EXAMPLE_QUESTIONS = [
    'How do I apply for a scholarship?',
    'How do I request a transcript of records?',
    'What happens if I fail a subject?',
  ] as const;

  const uid = $props.id();
  const inputId = `${uid}-ask-input`;
  const panelId = `${uid}-ask-panel`;

  let open = $state(false);
  let launcherBottom = $state(24);
  let hasUnread = $state(true);
  let query = $state('');
  let phase = $state<Phase>('idle');
  let sources = $state<AskSource[]>([]);
  let segments = $state<AnswerSegment[]>([]);
  let lastQuestion = $state('');
  let history = $state<{ question: string; phase: Phase; sources: AskSource[]; segments: AnswerSegment[] }[]>([]);

  let launcherEl = $state<HTMLButtonElement | null>(null);
  let inputEl: HTMLInputElement | undefined = $state();
  let scrollEl: HTMLDivElement | undefined = $state();
  let keyboardInset = $state(0);
  let visualHeight = $state<number | null>(null);

  function animateEntry(node: HTMLElement, kind: 'message' | 'sources' = 'message') {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const distance = kind === 'message' ? 5 : 3;
    const animation = node.animate(
      [
        { opacity: 0, transform: `translateY(${distance}px)` },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 200, easing: 'ease-out' },
    );
    return () => animation.cancel();
  }

  const busy = $derived(phase === 'loading' || phase === 'asking');
  const panelStyle = $derived(
    keyboardInset > 0 && visualHeight
      ? `bottom: ${keyboardInset + 12}px; max-height: ${Math.max(0, visualHeight - 92)}px;`
      : `bottom: ${launcherBottom + 72}px; max-height: calc(100dvh - ${launcherBottom + 152}px);`,
  );

  async function openWidget() {
    const gear = launcherEl?.querySelector('svg');
    if (gear && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gear.animate(
        [{ transform: 'rotate(0deg)' }, { transform: 'rotate(45deg)' }, { transform: 'rotate(0deg)' }],
        { duration: 450, easing: 'ease-in-out' },
      );
    }
    open = true;
    hasUnread = false;
    await tick();
    if (!window.matchMedia('(pointer: coarse)').matches && window.innerWidth >= 640) {
      inputEl?.focus();
    }
  }

  function closeWidget() {
    open = false;
    launcherEl?.focus();
  }

  function closeForMobileSource(event: MouseEvent) {
    if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && window.matchMedia('(max-width: 767px)').matches) {
      open = false;
    }
  }

  function handleAnswerClick(event: MouseEvent) {
    if (!(event.target instanceof Element) || !scrollEl?.contains(event.target)) return;
    const citation = event.target.closest<HTMLAnchorElement>('a[data-citation]');
    if (!citation || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const href = citation.getAttribute('href');
    if (!href || !href.startsWith('/') || href.startsWith('//')) return;
    event.preventDefault();
    closeForMobileSource(event);
    void goto(href);

  }

  $effect(() => {
    if (!open) return;
    const updatePosition = () => {
      if (launcherEl) {
        launcherBottom = Math.max(24, window.innerHeight - launcherEl.getBoundingClientRect().bottom);
      }
    };
    updatePosition();
    window.addEventListener('scroll', updatePosition, { passive: true });
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition);
      window.removeEventListener('resize', updatePosition);
    };
  });

  $effect(() => {
    const onOpenEvent = () => {
      void openWidget();
    };
    window.addEventListener('geary:open-ask', onOpenEvent);
    document.addEventListener('click', handleAnswerClick, true);
    return () => {
      window.removeEventListener('geary:open-ask', onOpenEvent);
      document.removeEventListener('click', handleAnswerClick, true);
    };
  });

  $effect(() => {
    if (!open || typeof window === 'undefined' || !window.visualViewport) {
      keyboardInset = 0;
      visualHeight = null;
      return;
    }
    const vv = window.visualViewport;
    const syncViewport = () => {
      const inset = Math.max(0, Math.round(window.innerHeight - (vv.height + vv.offsetTop)));
      keyboardInset = inset > 40 ? inset : 0;
      visualHeight = inset > 40 ? Math.round(vv.height) : null;
      if (inset > 40 && scrollEl) {
        scrollEl.scrollTop = scrollEl.scrollHeight;
      }
    };
    syncViewport();
    vv.addEventListener('resize', syncViewport);
    vv.addEventListener('scroll', syncViewport);
    return () => {
      vv.removeEventListener('resize', syncViewport);
      vv.removeEventListener('scroll', syncViewport);
    };
  });

  async function submitQuestion(question: string) {
    const trimmed = question.trim();
    if (!trimmed || busy) return;

    if (lastQuestion) history = [...history, { question: lastQuestion, phase, sources, segments }];
    query = '';
    phase = 'asking';
    sources = [];
    segments = [];
    lastQuestion = trimmed;
    await tick();
    if (scrollEl) scrollEl.scrollTop = scrollEl.scrollHeight;

    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream, application/json',
        },
        body: JSON.stringify({
          query: trimmed,
          currentPath: page.url.pathname,
          stream: true,
          history: history
            .filter((turn) => turn.phase === 'answered')
            .slice(-6)
            .map((turn) => ({
              question: turn.question,
              answer: turn.segments
                .filter((segment) => segment.type === 'text')
                .map((segment) => segment.text)
                .join(''),
            })),
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const contentType = response.headers.get('content-type') ?? '';
      let retrievedSources: AskSource[] = [];
      let intent: 'search' | 'chitchat' | 'clarify' = 'search';
      let rawAnswer = '';

      if (contentType.includes('text/event-stream') && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let currentEvent = 'message';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine) {
              currentEvent = 'message';
              continue;
            }
            if (trimmedLine.startsWith('event:')) {
              currentEvent = trimmedLine.slice(6).trim();
              continue;
            }
            if (!trimmedLine.startsWith('data:')) continue;
            const payloadStr = trimmedLine.slice(5).trim();
            if (!payloadStr) continue;

            const payload = JSON.parse(payloadStr) as Record<string, unknown>;
            if (currentEvent === 'meta') {
              if (Array.isArray(payload.sources)) {
                retrievedSources = payload.sources as AskSource[];
                sources = retrievedSources;
              }
              if (
                payload.intent === 'chitchat' ||
                payload.intent === 'clarify' ||
                payload.intent === 'search'
              ) {
                intent = payload.intent;
              }
            } else if (currentEvent === 'token') {
              const delta = typeof payload.text === 'string' ? payload.text : '';
              if (delta) {
                rawAnswer += delta;
                segments = [{ type: 'text', text: rawAnswer }];
                if (scrollEl) scrollEl.scrollTop = scrollEl.scrollHeight;
              }
            } else if (currentEvent === 'done') {
              if (typeof payload.answer === 'string') rawAnswer = payload.answer;
            } else if (currentEvent === 'error') {
              throw new Error(typeof payload.error === 'string' ? payload.error : 'Stream error');
            }
          }
        }
      } else {
        const data = (await response.json()) as {
          answer?: string;
          sources?: AskSource[];
          intent?: 'search' | 'chitchat' | 'clarify';
        };
        rawAnswer = data.answer ?? '';
        retrievedSources = Array.isArray(data.sources) ? data.sources : [];
        intent = data.intent ?? 'search';
        sources = retrievedSources;
      }

      if (intent === 'chitchat' || intent === 'clarify') {
        const cleaned = rawAnswer.trim();
        if (!cleaned) {
          phase = 'not-covered';
        } else {
          segments = [{ type: 'text', text: cleaned }];
          phase = 'answered';
        }
      } else {
        const parsed = parseCitedAnswer(rawAnswer, retrievedSources);
        if (parsed.status === 'not-covered') {
          segments = [];
          phase = 'not-covered';
        } else if (!parsed.segments.some((segment) => segment.type === 'citation')) {
          segments = [];
          phase = 'uncited';
        } else {
          segments = parsed.segments;
          phase = 'answered';
        }
      }
    } catch {
      segments = [];
      phase = 'api-error';
    } finally {
      await tick();
      if (scrollEl) scrollEl.scrollTop = scrollEl.scrollHeight;
    }
  }

  function citedSources(turnSources: AskSource[], answerSegments: AnswerSegment[]): AskSource[] {
    const cited = new Set(answerSegments.flatMap((segment) => segment.type === 'citation' ? [segment.n] : []));
    const seen = new Set<string>();
    return turnSources.filter((source) => {
      if (!cited.has(source.n) || seen.has(source.slug)) return false;
      seen.add(source.slug);
      return true;
    });
  }

  function renumberCitations(answerSegments: AnswerSegment[], displayedSources: AskSource[]): AnswerSegment[] {
    return answerSegments.map((segment) => {
      if (segment.type !== 'citation') return segment;
      const index = displayedSources.findIndex((source) => source.url === segment.url && source.title === segment.title);
      return index < 0 ? segment : { ...segment, n: index + 1 };
    });
  }

  function onSubmit(event: SubmitEvent) {
    event.preventDefault();
    void submitQuestion(query);
  }

  function onExampleClick(example: string) {
    void submitQuestion(example);
  }

  function onInputFocus() {
    requestAnimationFrame(() => {
      if (scrollEl) scrollEl.scrollTop = scrollEl.scrollHeight;
      inputEl?.scrollIntoView({ block: 'nearest' });
    });
  }
</script>

<Popover.Root open={open} onOpenChange={(next) => next ? void openWidget() : closeWidget()}>
  <Popover.ContentStatic
    id={panelId}
    onOpenAutoFocus={(event) => event.preventDefault()}
    onInteractOutside={(event) => event.preventDefault()}
    aria-label="Ask Geary"
    style={panelStyle}
    class={`geary-popover fixed right-4 bottom-24 z-50 flex h-[min(80dvh,720px)] w-[calc(100vw-2rem)] max-w-[400px] flex-col overflow-hidden rounded-2xl border border-border-subtle bg-canvas-paper shadow-2xl sm:right-6 sm:h-auto`}
  >
    <header class="flex items-center justify-between gap-3 border-b border-border-subtle bg-surface-card px-4 py-3">
      <div class="flex items-center gap-2.5">
        <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" class="h-6 w-6 shrink-0">
          <g fill="var(--color-brand-crimson)">
            <rect x="13" y="2" width="6" height="28" rx="1.5" />
            <rect x="13" y="2" width="6" height="28" rx="1.5" transform="rotate(45 16 16)" />
            <rect x="13" y="2" width="6" height="28" rx="1.5" transform="rotate(90 16 16)" />
            <rect x="13" y="2" width="6" height="28" rx="1.5" transform="rotate(135 16 16)" />
            <circle cx="16" cy="16" r="10.5" />
          </g>
          <circle cx="16" cy="16" r="6.5" fill="var(--color-brand-gold)" />
          <circle cx="16" cy="16" r="3.4" fill="var(--color-surface-card)" />
        </svg>
        <h2 class="font-heading text-sm font-bold leading-tight text-ink-primary">
          Ask Geary
        </h2>
      </div>

      <button
        type="button"
        onclick={closeWidget}
        aria-label="Close Ask Geary"
        class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink-primary"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="h-4 w-4"
        >
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      </button>
    </header>

    <div bind:this={scrollEl} class="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
      <div class="flex justify-start">
        <div class="max-w-[85%] rounded-2xl rounded-tl-sm border border-border-subtle bg-surface-card px-3.5 py-2.5 text-sm leading-relaxed text-ink-primary">
          Hi! What can I help you with?
        </div>
      </div>

      {#if phase === 'idle'}
        <div class="flex flex-wrap gap-1.5 pt-1">
          {#each EXAMPLE_QUESTIONS as example (example)}
            <button
              type="button"
              disabled={busy}
              onclick={() => onExampleClick(example)}
              class="rounded-full border border-border-subtle bg-surface-subtle px-3 py-1.5 text-left text-xs font-medium text-ink-secondary transition-colors hover:border-brand-crimson hover:text-brand-crimson disabled:opacity-60"
            >
              {example}
            </button>
          {/each}
        </div>
      {/if}

      {#each [...history, ...(lastQuestion ? [{ question: lastQuestion, phase, sources, segments }] : [])] as turn, index}
      {#if turn.question}
        <div class="flex justify-end" {@attach (node) => animateEntry(node)}>
          <div class="max-w-[85%] rounded-2xl rounded-tr-sm bg-brand-crimson-solid px-3.5 py-2.5 text-sm leading-relaxed text-white">
            {turn.question}
          </div>
        </div>
      {/if}

      <div aria-live="polite" class="space-y-3">
        {#if index === history.length && busy}
          <div class="flex justify-start" {@attach (node) => animateEntry(node)}>
            <p
              role="status"
              class="max-w-[85%] rounded-2xl rounded-tl-sm border border-border-subtle bg-surface-card px-3.5 py-2.5 text-sm text-ink-secondary"
            >
              Please wait...
            </p>
          </div>
        {/if}

        {#if turn.phase === 'answered'}
          {@const displayedSources = citedSources(turn.sources, turn.segments)}
          <div class="flex justify-start" {@attach (node) => animateEntry(node)}>
            <div class="max-w-[90%] rounded-2xl rounded-tl-sm border border-border-subtle bg-surface-card px-3.5 py-3">
              <div class="text-sm leading-relaxed text-ink-primary [&_p+p]:mt-2 [&_p+ul]:mt-1.5 [&_p+ol]:mt-1.5 [&_ul+p]:mt-2 [&_ol+p]:mt-2 [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li+li]:mt-0.5 [&_strong]:font-semibold [&_code]:rounded [&_code]:bg-surface-subtle [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-xs [&_blockquote]:my-1.5 [&_blockquote]:border-l-2 [&_blockquote]:border-brand-crimson/40 [&_blockquote]:pl-3 [&_blockquote]:text-ink-secondary [&_h1]:mt-2 [&_h1]:font-semibold [&_h2]:mt-2 [&_h2]:font-semibold [&_h3]:mt-1.5 [&_h3]:font-semibold [&_a:not([data-citation])]:text-brand-crimson [&_a:not([data-citation])]:underline [&_a:not([data-citation])]:underline-offset-2">
                <!-- eslint-disable-next-line svelte/no-at-html-tags -->
                {@html renderAskAnswerHtml(renumberCitations(turn.segments, displayedSources))}
              </div>

              {#if displayedSources.length > 0}
              <div class="mt-3 border-t border-border-subtle pt-2.5" {@attach (node) => animateEntry(node, 'sources')}>
                <h3 class="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                  Sources
                </h3>
                <ul class="mt-1.5 space-y-2">
                  {#each displayedSources as source, sourceIndex (source.slug)}
                    <li>
                      <a
                        href={source.url}
                        onclick={closeForMobileSource}
                        class="text-xs font-semibold text-brand-crimson hover:text-brand-crimson-hover hover:underline underline-offset-2 transition-colors"
                      >
                        {sourceIndex + 1}. {source.title}
                      </a>
                      {#if source.updatedDate}
                        <p class="mt-0.5 text-[11px] text-ink-secondary">
                          {formatArticleDate(new Date(`${source.updatedDate}T00:00:00`))}
                        </p>
                      {/if}
                    </li>
                  {/each}
                </ul>
              </div>
              {/if}
            </div>
          </div>
        {/if}

        {#if turn.phase === 'not-covered'}
          <div class="flex justify-start" {@attach (node) => animateEntry(node)}>
            <p class="max-w-[85%] rounded-2xl rounded-tl-sm border border-border-subtle bg-surface-card px-3.5 py-2.5 text-sm leading-relaxed text-ink-primary">
              Sorry, I don&apos;t know that yet. Please ask me another question.
            </p>
          </div>
        {/if}

        {#if turn.phase === 'uncited'}
          <div class="flex justify-start" {@attach (node) => animateEntry(node)}>
            <p class="max-w-[85%] rounded-2xl rounded-tl-sm border border-border-subtle bg-surface-card px-3.5 py-2.5 text-sm leading-relaxed text-ink-primary">
              Sorry, I couldn't produce an answer with sources. Please try again.
            </p>
          </div>
        {/if}

        {#if turn.phase === 'index-error' || turn.phase === 'api-error'}
          <div class="flex justify-start" {@attach (node) => animateEntry(node)}>
            <p class="max-w-[85%] rounded-2xl rounded-tl-sm border border-border-subtle bg-surface-card px-3.5 py-2.5 text-sm leading-relaxed text-ink-primary">
              Sorry, Ask Geary is unavailable at the moment. Please try again later.
            </p>
          </div>
        {/if}
      </div>
      {/each}
    </div>

    <form
      onsubmit={onSubmit}
      class="flex items-center gap-2 border-t border-border-subtle bg-surface-card p-3"
    >
      <label for={inputId} class="sr-only">
        Ask Geary a question about BulSU student life
      </label>
      <input
        bind:this={inputEl}
        id={inputId}
        type="text"
        inputmode="search"
        enterkeyhint="search"
        bind:value={query}
        onfocus={onInputFocus}
        placeholder="Ask Geary a question..."
        class="h-10 min-w-0 flex-1 rounded-xl border border-border-strong bg-canvas-paper px-3 text-sm text-ink-primary placeholder:text-ink-muted transition-colors focus:border-brand-crimson focus:outline-none focus:ring-2 focus:ring-brand-crimson/20"
      />
      <button
        type="submit"
        disabled={busy || query.trim().length === 0}
        aria-label="Send"
        title="Send"
        class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-crimson-solid text-white transition-colors hover:bg-brand-crimson-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {#if phase === 'asking'}
          <span aria-hidden="true" class="text-sm font-bold leading-none">…</span>
        {:else}
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="h-4 w-4"
          >
            <path d="m22 2-7 20-4-9-9-4Z" />
            <path d="M22 2 11 13" />
          </svg>
        {/if}
      </button>
    </form>
  </Popover.ContentStatic>

<div class="pointer-events-none sticky bottom-6 z-40 h-0 self-stretch">
<div class="pointer-events-auto absolute right-4 bottom-0 sm:right-6">
  <Popover.Trigger
    bind:ref={launcherEl}
    aria-label={hasUnread ? 'Ask Geary, 1 unread message' : 'Ask Geary'}
    title="Ask Geary"
    class="inline-flex h-14 w-14 items-center justify-center rounded-full border border-border-strong bg-surface-card shadow-lg transition-all duration-150 hover:scale-105 hover:border-brand-crimson hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-crimson focus-visible:ring-offset-2"
  >
    <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" class="h-7 w-7 shrink-0">
      <g fill="var(--color-brand-crimson)">
        <rect x="13" y="2" width="6" height="28" rx="1.5" />
        <rect x="13" y="2" width="6" height="28" rx="1.5" transform="rotate(45 16 16)" />
        <rect x="13" y="2" width="6" height="28" rx="1.5" transform="rotate(90 16 16)" />
        <rect x="13" y="2" width="6" height="28" rx="1.5" transform="rotate(135 16 16)" />
        <circle cx="16" cy="16" r="10.5" />
      </g>
      <circle cx="16" cy="16" r="6.5" fill="var(--color-brand-gold)" />
      <circle cx="16" cy="16" r="3.4" fill="var(--color-surface-card)" />
    </svg>
  </Popover.Trigger>

  {#if hasUnread}
    <span
      aria-hidden="true"
      data-testid="ask-unread-badge"
      class="pointer-events-none absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-crimson-solid px-1 text-[11px] font-bold leading-none text-white ring-2 ring-canvas-paper"
    >
      1
    </span>
  {/if}
</div>
</div>

</Popover.Root>
