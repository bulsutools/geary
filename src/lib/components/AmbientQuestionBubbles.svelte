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
  let mobilePositions = $state([0.25, 0.75, 0.65, 0.35]);
  let isOutOfView = $state(false);
  let isDocHidden = $state(false);

  const isPaused = $derived(isOutOfView || isDocHidden);

  function recycleSlot(index: number) {
    const activeIds = new Set(slotQuestions.filter((_, i) => i !== index).map((q) => q.id));
    slotQuestions[index] = deck.next(activeIds);
    if (index < mobilePositions.length) mobilePositions[index] = Math.random();
  }

  onMount(() => {
    // Keep the server-rendered mobile bubbles stable until their first pass ends.
    if (window.matchMedia('(min-width: 768px)').matches) {
      const initial: AmbientQuestion[] = [];
      const seen = new Set<string>();
      for (let i = 0; i < STREAM_SLOTS.length; i++) {
        const next = deck.next(seen);
        seen.add(next.id);
        initial.push(next);
      }
      slotQuestions = initial;
    }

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
  {#each [0, 2, 4, 6] as laneStart (laneStart)}
    <div class="ambient-lane">
      {#each STREAM_SLOTS.slice(laneStart, laneStart + 2) as slot, slotIndex}
        {@const index = laneStart + slotIndex}
        {@const question = slotQuestions[index]}
        {@const tone = TONE_CLASSES[question.tone]}
        <div
          data-ambient-bubble
          class:mobile-second-slot={slotIndex === 1}
          onanimationiteration={() => recycleSlot(index)}
          class={`ambient-bubble absolute left-0 whitespace-nowrap rounded-2xl border px-3.5 py-1.5 text-xs leading-snug font-medium opacity-85 dark:opacity-90 lg:px-4 lg:py-2 lg:text-sm ${slot.visibilityClass} ${slot.laneClass} ${tone.bubble}`}
          style={slot.motionStyle}
          style:--mobile-position={mobilePositions[index] ?? 0}
        >
          <span>{question.text}</span>
          <span class={`absolute h-2.5 w-2.5 rotate-45 ${slot.tailClass} ${tone.tail}`}></span>
        </div>
      {/each}
    </div>
  {/each}
</div>

<style>
  .ambient-lane {
    display: contents;
  }

  @media (width < 768px) {
    .ambient-bubbles {
      position: relative;
      display: grid;
      grid-column: 1;
      grid-row: 1 / 4;
      grid-template-rows: subgrid;
    }

    .ambient-lane {
      position: relative;
      display: block;
      overflow: hidden;
      container-type: size;
    }

    .ambient-lane:nth-child(2) {
      grid-row: 3;
    }

    .ambient-lane:nth-child(n + 3) {
      display: none;
    }

    .ambient-bubble {
      top: calc(0.5rem + var(--mobile-position) * max(0px, 100cqh - 3rem));
      bottom: auto;
    }
  }

  @media (max-height: 639px) {
    .ambient-bubbles {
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

  @keyframes ambient-mobile-stream-ltr {
    from {
      transform: translateX(-100%);
    }
    to {
      transform: translateX(100vw);
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    .ambient-bubble {
      animation: ambient-stream-ltr var(--dur, 40s) linear var(--delay, 0s) infinite;
      will-change: transform;
    }

    @media (width < 768px) {
      .ambient-bubble {
        --mobile-stagger: 0s;
        animation: ambient-mobile-stream-ltr var(--dur) linear
          calc(-1.5s - var(--mobile-stagger)) infinite both;
      }

      .ambient-bubble.mobile-second-slot {
        --mobile-stagger: calc(var(--dur) / 2);
      }
    }

    .ambient-bubbles.is-paused .ambient-bubble {
      animation-play-state: paused;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .ambient-bubbles {
      display: none;
    }
  }
</style>
