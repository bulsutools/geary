export type AnimationControl = { stop: () => void };

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

/** Smoothly interpolate a numeric value using requestAnimationFrame with a glide curve. */
export function animateValue(
  from: number,
  to: number,
  options: {
    duration: number;
    onUpdate: (value: number) => void;
    onComplete?: () => void;
  },
): AnimationControl {
  const durationMs = Math.max(options.duration * 1000, 1);
  const start = performance.now();
  let stopped = false;
  let rafId: number | undefined;

  function tick(now: number) {
    if (stopped) return;
    const raw = Math.min((now - start) / durationMs, 1);
    const eased = easeOutQuint(raw);
    options.onUpdate(from + (to - from) * eased);
    if (raw < 1) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = undefined;
      options.onComplete?.();
    }
  }

  rafId = requestAnimationFrame(tick);

  return {
    stop() {
      stopped = true;
      if (rafId !== undefined) {
        cancelAnimationFrame(rafId);
        rafId = undefined;
      }
    },
  };
}
