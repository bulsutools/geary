<script lang="ts">
  import { onMount } from 'svelte';
  import {
    createQuestionDeck,
    pickAmbientQuestions,
    type AmbientQuestion,
    type BubbleTone,
  } from '#lib/ambient-questions';

  interface StreamSlot {
    visibilityClass: string;
    laneClass: string;
    tailClass: string;
    motionStyle: string;
  }

  // 4 horizontal lanes (2 above central hero content, 2 below) x 2 recycled slots per lane.
  // Slots in the same lane share identical duration and are offset by 50% so they never overtake.
  const STREAM_SLOTS: readonly StreamSlot[] = [
    // Lane 1 (md+): top outer
    {
      visibilityClass: 'block',
      laneClass: 'top-[2%]',
      tailClass: '-bottom-[5px] left-4 border-b border-r',
      motionStyle: '--dur: 38s; --delay: -6.8s;',
    },
    {
      visibilityClass: 'block',
      laneClass: 'top-[2%]',
      tailClass: '-bottom-[5px] left-4 border-b border-r',
      motionStyle: '--dur: 38s; --delay: -25.8s;',
    },
    // Lane 2 (md+): bottom outer
    {
      visibilityClass: 'block',
      laneClass: 'bottom-[2%]',
      tailClass: '-top-[5px] left-4 border-t border-l',
      motionStyle: '--dur: 42s; --delay: -13.5s;',
    },
    {
      visibilityClass: 'block',
      laneClass: 'bottom-[2%]',
      tailClass: '-top-[5px] left-4 border-t border-l',
      motionStyle: '--dur: 42s; --delay: -34.5s;',
    },
    // Lane 3 (lg+): top inner
    {
      visibilityClass: 'hidden lg:block',
      laneClass: 'top-[12%]',
      tailClass: '-bottom-[5px] left-4 border-b border-r',
      motionStyle: '--dur: 45s; --delay: -16.2s;',
    },
    {
      visibilityClass: 'hidden lg:block',
      laneClass: 'top-[12%]',
      tailClass: '-bottom-[5px] left-4 border-b border-r',
      motionStyle: '--dur: 45s; --delay: -38.7s;',
    },
    // Lane 4 (lg+): bottom inner
    {
      visibilityClass: 'hidden lg:block',
      laneClass: 'bottom-[12%]',
      tailClass: '-top-[5px] left-4 border-t border-l',
      motionStyle: '--dur: 35s; --delay: -5.2s;',
    },
    {
      visibilityClass: 'hidden lg:block',
      laneClass: 'bottom-[12%]',
      tailClass: '-top-[5px] left-4 border-t border-l',
      motionStyle: '--dur: 35s; --delay: -22.7s;',
    },
  ];

  const TONE_CLASSES: Record<BubbleTone, { bubble: string; tail: string }> = {
    neutral: {
      bubble: 'bg-surface-card border-border-subtle text-ink-secondary',
      tail: 'bg-surface-card border-border-subtle',
    },
    crimson: {
      bubble: 'bg-brand-crimson-wash border-brand-crimson/20 text-brand-crimson dark:text-brand-crimson-hover',
      tail: 'bg-brand-crimson-wash border-brand-crimson/20',
    },
    gold: {
      bubble: 'bg-brand-gold-wash border-brand-gold/25 text-brand-gold-ink',
      tail: 'bg-brand-gold-wash border-brand-gold/25',
    },
  };

  // Deterministic SSR initial values; client shuffles & recycles via createQuestionDeck.
  let slotQuestions = $state<AmbientQuestion[]>(pickAmbientQuestions(STREAM_SLOTS.length));
  const deck = createQuestionDeck();

  let containerEl: HTMLDivElement | undefined = $state();
  let userPaused = $state(false);
  let isOutOfView = $state(false);
  let isDocHidden = $state(false);

  const isPaused = $derived(userPaused || isOutOfView || isDocHidden);

  function recycleSlot(index: number) {
    const activeIds = new Set(slotQuestions.filter((_, i) => i !== index).map((q) => q.id));
    slotQuestions[index] = deck.next(activeIds);
  }

  onMount(() => {
    // Shuffle initial visible questions on client mount while avoiding duplicates.
    const initial: AmbientQuestion[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < STREAM_SLOTS.length; i++) {
      const next = deck.next(seen);
      seen.add(next.id);
      initial.push(next);
    }
    slotQuestions = initial;

    isDocHidden = document.hidden;
    const handleVisibility = () => {
      isDocHidden = document.hidden;
    };
    document.addEventListener('visibilitychange', handleVisibility);

    let observer: IntersectionObserver | undefined;
    if (containerEl && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          isOutOfView = !entries.some((entry) => entry.isIntersecting);
        },
        { threshold: 0.05 },
      );
      observer.observe(containerEl);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      observer?.disconnect();
    };
  });
</script>

<div
  bind:this={containerEl}
  class="ambient-bubbles pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
  class:is-paused={isPaused}
  aria-hidden="true"
>
  {#each STREAM_SLOTS as slot, index (index)}
    {@const question = slotQuestions[index]}
    {@const tone = TONE_CLASSES[question.tone]}
    <div
      data-ambient-bubble
      onanimationiteration={() => recycleSlot(index)}
      class={`ambient-bubble absolute left-0 whitespace-nowrap rounded-2xl border px-3.5 py-1.5 text-xs leading-snug font-medium opacity-85 dark:opacity-90 lg:px-4 lg:py-2 lg:text-sm ${slot.visibilityClass} ${slot.laneClass} ${tone.bubble}`}
      style={slot.motionStyle}
    >
      <span>{question.text}</span>
      <span class={`absolute h-2.5 w-2.5 rotate-45 ${slot.tailClass} ${tone.tail}`}></span>
    </div>
  {/each}
</div>

<button
  type="button"
  onclick={() => (userPaused = !userPaused)}
  aria-pressed={userPaused}
  aria-label={userPaused ? 'Resume ambient question stream' : 'Pause ambient question stream'}
  title={userPaused ? 'Resume background questions' : 'Pause background questions'}
  class="ambient-stream-toggle absolute left-4 bottom-4 z-10 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-surface-card/90 text-ink-muted transition-colors hover:border-brand-crimson hover:text-brand-crimson focus-visible:outline-2 focus-visible:outline-brand-crimson"
>
  {#if userPaused}
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" class="h-3.5 w-3.5">
      <path d="M8 5v14l11-7z" />
    </svg>
  {:else}
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" class="h-3.5 w-3.5">
      <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
    </svg>
  {/if}
</button>

<style>
  @media (max-height: 639px) {
    .ambient-bubbles,
    .ambient-stream-toggle {
      display: none;
    }
  }

  @keyframes ambient-stream-ltr {
    0% {
      transform: translate3d(-115%, 0, 0);
    }
    100% {
      transform: translate3d(calc(100vw + 15%), 0, 0);
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    .ambient-bubble {
      animation: ambient-stream-ltr var(--dur, 40s) linear var(--delay, 0s) infinite;
      will-change: transform;
    }

    .ambient-bubbles.is-paused .ambient-bubble {
      animation-play-state: paused;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .ambient-bubbles,
    .ambient-stream-toggle {
      display: none;
    }
  }
</style>
