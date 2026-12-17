<script lang="ts">
  import { pickAmbientQuestions, type BubbleTone } from '#lib/ambient-questions';

  interface BubbleSlot {
    /** Tailwind responsive visibility class for progressive disclosure */
    visibilityClass: string;
    /** Positioning classes for the anchor */
    positionClass: string;
    /** Speech tail positioning + border edges */
    tailClass: string;
    /** CSS custom properties for staggered, independent float */
    motionStyle: string;
  }

  const BUBBLE_SLOTS: readonly BubbleSlot[] = [
    {
      // Slot 1 (mobile+): top-left
      visibilityClass: 'block',
      positionClass: 'top-[8%] left-[4%] md:top-[11%] md:left-[6%] xl:top-[11%] xl:left-[12%] 2xl:left-[17%]',
      tailClass: '-bottom-[5px] right-4 border-r border-b',
      motionStyle: '--dx: 4px; --dy: -9px; --rot: -0.7deg; --dur: 9.2s; --delay: -1.5s;',
    },
    {
      // Slot 2 (mobile+): bottom-right
      visibilityClass: 'block',
      positionClass: 'bottom-[8%] right-[4%] md:bottom-[11%] md:right-[6%] xl:bottom-[13%] xl:right-[12%] 2xl:right-[17%]',
      tailClass: '-top-[5px] left-4 border-t border-l',
      motionStyle: '--dx: -5px; --dy: 8px; --rot: 0.8deg; --dur: 10.4s; --delay: -4.2s;',
    },
    {
      // Slot 3 (lg+): mid-left gutter
      visibilityClass: 'hidden lg:block',
      positionClass: 'top-[26%] left-[2%] xl:top-[44%] xl:left-[4.5%] 2xl:left-[11%]',
      tailClass: 'top-1/2 -right-[5px] -translate-y-1/2 border-t border-r',
      motionStyle: '--dx: 5px; --dy: -11px; --rot: 0.9deg; --dur: 8.6s; --delay: -2.8s;',
    },
    {
      // Slot 4 (lg+): mid-right gutter
      visibilityClass: 'hidden lg:block',
      positionClass: 'bottom-[26%] right-[2%] xl:top-[42%] xl:bottom-auto xl:right-[4.5%] 2xl:right-[11%]',
      tailClass: 'top-1/2 -left-[5px] -translate-y-1/2 border-b border-l',
      motionStyle: '--dx: -4px; --dy: 10px; --rot: -0.9deg; --dur: 11.2s; --delay: -5.6s;',
    },
    {
      // Slot 5 (mobile+): upper-right, aligned horizontally with Slot 1
      visibilityClass: 'block',
      positionClass: 'top-[8%] right-[4%] md:top-[11%] md:right-[6%] xl:top-[11%] xl:right-[12%] 2xl:right-[17%]',
      tailClass: '-bottom-[5px] left-4 border-b border-l',
      motionStyle: '--dx: 3px; --dy: -7px; --rot: 0.6deg; --dur: 7.8s; --delay: -3.1s;',
    },
    {
      // Slot 6 (mobile+): lower-left, aligned horizontally with Slot 2
      visibilityClass: 'block',
      positionClass: 'bottom-[8%] left-[4%] md:bottom-[11%] md:left-[6%] xl:bottom-[13%] xl:left-[12%] 2xl:left-[17%]',
      tailClass: '-top-[5px] right-4 border-t border-r',
      motionStyle: '--dx: -6px; --dy: 7px; --rot: -0.6deg; --dur: 9.8s; --delay: -6.4s;',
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

  const questions = pickAmbientQuestions(BUBBLE_SLOTS.length);
</script>

<div
  class="ambient-bubbles pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
  aria-hidden="true"
>
  {#each questions as question, index (question.id)}
    {@const slot = BUBBLE_SLOTS[index]}
    {@const tone = TONE_CLASSES[question.tone]}
    <div
      data-ambient-bubble
      class={`ambient-bubble absolute max-w-[152px] rounded-2xl border px-3 py-2 text-xs leading-snug font-medium opacity-85 dark:opacity-90 md:max-w-[180px] md:px-4 md:py-2.5 md:text-sm xl:max-w-[220px] ${slot.visibilityClass} ${slot.positionClass} ${tone.bubble}`}
      style={slot.motionStyle}
    >
      <span>{question.text}</span>
      <span class={`absolute h-2.5 w-2.5 rotate-45 ${slot.tailClass} ${tone.tail}`}></span>
    </div>
  {/each}
</div>

<style>
  @media (max-height: 639px) {
    .ambient-bubbles {
      display: none;
    }
  }

  @keyframes ambient-float {
    0%,
    100% {
      transform: translate3d(0, 0, 0) rotate(0deg);
    }
    50% {
      transform: translate3d(var(--dx, 4px), var(--dy, -9px), 0) rotate(var(--rot, 0.8deg));
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    .ambient-bubble {
      animation: ambient-float var(--dur, 9s) ease-in-out var(--delay, 0s) infinite;
      will-change: transform;
    }
  }
</style>
