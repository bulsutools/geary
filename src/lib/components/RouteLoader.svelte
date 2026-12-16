<div
  role="status"
  aria-label="Loading page"
  class="geary-loader-fade flex h-full min-h-[60vh] w-full items-center justify-center"
>
  <svg
    aria-hidden="true"
    viewBox="0 0 32 32"
    fill="none"
    class="h-10 w-10 motion-safe:animate-[spin_1.2s_linear_infinite]"
  >
    <g fill="var(--color-brand-crimson)">
      <rect x="13" y="2" width="6" height="28" rx="1.5" />
      <rect x="13" y="2" width="6" height="28" rx="1.5" transform="rotate(45 16 16)" />
      <rect x="13" y="2" width="6" height="28" rx="1.5" transform="rotate(90 16 16)" />
      <rect x="13" y="2" width="6" height="28" rx="1.5" transform="rotate(135 16 16)" />
      <circle cx="16" cy="16" r="10.5" />
    </g>
    <circle cx="16" cy="16" r="6.5" fill="var(--color-brand-gold)" />
    <circle cx="16" cy="16" r="3.4" fill="var(--color-canvas-paper)" />
  </svg>
</div>

<style>
  @media (prefers-reduced-motion: no-preference) {
    .geary-loader-fade {
      animation: geary-loader-in 120ms ease-out 100ms both;
    }
  }
  @keyframes geary-loader-in {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }
</style>
