<script module lang="ts">
  import type { AskIndexItem } from '#lib/ask';

  let cachedAskIndex: AskIndexItem[] | null = null;
  let pendingAskIndex: Promise<AskIndexItem[]> | null = null;

  async function loadAskIndex(): Promise<AskIndexItem[]> {
    if (cachedAskIndex) {
      return cachedAskIndex;
    }
    if (!pendingAskIndex) {
      pendingAskIndex = fetch('/ask-index.json')
        .then(async (response) => {
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          const data = (await response.json()) as AskIndexItem[];
          cachedAskIndex = data;
          return data;
        })
        .finally(() => {
          pendingAskIndex = null;
        });
    }
    return pendingAskIndex;
  }
</script>

<script lang="ts">
  import { tick } from 'svelte';
  import { animate } from 'motion';
  import { fade } from 'svelte/transition';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { formatArticleDate } from '#lib/articles';
  import {
    hasAnswerableEvidence,
    retrieveFollowUpSources,
    parseCitedAnswer,
    renderAskAnswerHtml,
    retrieveAskSources,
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
  let footerVisible = $state(false);
  let hasUnread = $state(true);
  let query = $state('');
  let phase = $state<Phase>('idle');
  let sources = $state<AskSource[]>([]);
  let segments = $state<AnswerSegment[]>([]);
  let lastQuestion = $state('');
  let history = $state<{ question: string; phase: Phase; sources: AskSource[]; segments: AnswerSegment[] }[]>([]);

  let launcherEl: HTMLButtonElement | undefined = $state();
  let inputEl: HTMLInputElement | undefined = $state();
  let scrollEl: HTMLDivElement | undefined = $state();
  let keyboardInset = $state(0);
  let visualHeight = $state<number | null>(null);

  function animateEntry(node: HTMLElement, kind: 'panel' | 'message' | 'sources' = 'message') {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const distance = kind === 'panel' ? 6 : kind === 'message' ? 5 : 3;
    const controls = animate(node, { opacity: [0, 1], y: [distance, 0] }, { duration: 0.2, ease: 'easeOut' });
    return () => controls.stop();
  }

  function panelExit(node: Element) {
    return fade(node, { duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 120 });
  }

  const busy = $derived(phase === 'loading' || phase === 'asking');
  const panelStyle = $derived(
    keyboardInset > 0 && visualHeight
      ? `bottom: ${keyboardInset + 12}px; max-height: ${Math.max(0, visualHeight - 92)}px;`
      : undefined,
  );

  async function openWidget() {
    const gear = launcherEl?.querySelector('svg');
    if (gear && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      animate(gear, { rotate: [0, 45, 0] }, { duration: 0.45, ease: 'easeInOut' });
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

  function toggleWidget() {
    if (open) {
      closeWidget();
    } else {
      void openWidget();
    }
  }

  $effect(() => {
    void page.url.pathname;
    footerVisible = false;
    let observer: IntersectionObserver | undefined;
    let cancelled = false;
    void tick().then(() => {
      if (cancelled) return;
      const footer = document.querySelector('footer');
      if (!footer) return;
      observer = new IntersectionObserver(([entry]) => { footerVisible = entry?.isIntersecting ?? false; });
      observer.observe(footer);
    });
    return () => { cancelled = true; observer?.disconnect(); };
  });

  $effect(() => {
    const onOpenEvent = () => {
      void openWidget();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open) {
        closeWidget();
      }
    };
    window.addEventListener('geary:open-ask', onOpenEvent);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', handleAnswerClick, true);
    return () => {
      window.removeEventListener('geary:open-ask', onOpenEvent);
      document.removeEventListener('keydown', onKeyDown);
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

  function conversationalReply(question: string): string | undefined {
    const text = question.toLowerCase().replace(/[^a-z0-9\s']/g, '').trim().replace(/\s+/g, ' ');
    if (/^(hi|hello|hey|good morning|good afternoon|good evening)$/.test(text)) return 'Hi! What can I help you find about BulSU?';
    if (/^(thanks|thank you|thank you so much|thanks so much|thank u)$/.test(text)) return "You're welcome!";
    if (/^(bye|goodbye|see you)$/.test(text)) return 'Take care!';
    if (/^(how are you|how are you doing)$/.test(text)) return 'Ready to help! What would you like to know?';
    if (/^(who are you|what are you)$/.test(text)) return "I'm Ask Geary. I answer questions using information from Geary's sources.";
    if (/^(what can you do|what do you do|help)$/.test(text)) return 'I can help you find information in Geary. Try asking how to request a transcript or file a leave of absence.';
    if (/^(can you help me|i have another question)$/.test(text)) return 'Sure! What would you like to know?';
    if (/^(i dont understand|i don't understand|i am confused|im confused)$/.test(text)) return 'No problem. Which part would you like me to explain?';
    if (/^(tell me more|explain more)$/.test(text)) return 'Which part would you like me to explain?';
    if (/^(thats wrong|that's wrong|that is wrong)$/.test(text)) return 'Thanks for pointing that out. Which detail seems wrong?';
    if (/^(what is the weather|whats the weather|what's the weather)$/.test(text)) return "I don't have live weather information. I can help you find BulSU information in Geary.";
    if (/^(write my essay|write an essay for me)$/.test(text)) return 'I can help you find and understand information in Geary.';
    return undefined;
  }

  async function submitQuestion(question: string) {
    const trimmed = question.trim();
    if (!trimmed || busy) return;

    if (lastQuestion) history = [...history, { question: lastQuestion, phase, sources, segments }];
    query = '';
    phase = 'loading';
    sources = [];
    segments = [];
    lastQuestion = trimmed;
    const reply = conversationalReply(trimmed);
    if (reply) {
      segments = [{ type: 'text', text: reply }];
      phase = 'answered';
      await tick();
      if (scrollEl) scrollEl.scrollTop = scrollEl.scrollHeight;
      return;
    }
    await tick();
    if (scrollEl) scrollEl.scrollTop = scrollEl.scrollHeight;

    let items;
    try {
      items = await loadAskIndex();
    } catch {
      phase = 'index-error';
      return;
    }

    const previous = history.at(-1);
    const referential = /\b(it|its|they|them|their|that|those|this|these)\b/i.test(trimmed);
    const retrieved = referential && previous?.sources.length
      ? retrieveFollowUpSources(items, trimmed, previous.sources)
      : retrieveAskSources(items, trimmed);
    if (!hasAnswerableEvidence(retrieved)) {
      sources = [];
      phase = 'not-covered';
      return;
    }

    sources = retrieved;
    phase = 'asking';

    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed, sources: retrieved, history: history.filter((turn) => turn.phase === 'answered').slice(-4).map((turn) => ({
          question: turn.question,
          answer: turn.segments.filter((segment) => segment.type === 'text').map((segment) => segment.text).join(''),
        })) }),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = (await response.json()) as { answer?: string };
      const parsed = parseCitedAnswer(data.answer ?? '', retrieved);
      if (parsed.status === 'not-covered') {
        phase = 'not-covered';
      } else if (!parsed.segments.some((segment) => segment.type === 'citation')) {
        phase = 'uncited';
      } else {
        segments = parsed.segments;
        phase = 'answered';
      }
    } catch {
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

{#if open}
  <div
    id={panelId}
    {@attach (node) => animateEntry(node, 'panel')}
    out:panelExit
    role="dialog"
    aria-label="Ask Geary"
    style={panelStyle}
    class={`fixed right-4 ${footerVisible ? 'bottom-40 max-h-[calc(100dvh-15rem)]' : 'bottom-24 max-h-[calc(100dvh-11rem)]'} z-50 flex h-[min(80dvh,720px)] w-[calc(100vw-2rem)] max-w-[400px] flex-col overflow-hidden rounded-2xl border border-border-subtle bg-canvas-paper shadow-2xl sm:right-6 sm:bottom-24 sm:h-auto sm:max-h-[min(76dvh,560px,calc(100dvh-11rem))]`}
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
  </div>
{/if}

<div class={`fixed right-4 ${footerVisible ? 'bottom-24' : 'bottom-6'} z-40 sm:right-6 sm:bottom-6`}>
  <button
    bind:this={launcherEl}
    type="button"
    onclick={toggleWidget}
    aria-label={hasUnread ? 'Ask Geary, 1 unread message' : 'Ask Geary'}
    aria-expanded={open}
    aria-controls={panelId}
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
  </button>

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
