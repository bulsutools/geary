import {
  computePanViewBox,
  computePinchViewBox,
  computeZoomViewBox,
  DEFAULT_MAP_VIEWBOX,
  focusBuildingViewBox,
  type ViewBoxRect,
} from '#lib/map-search';
import type { CampusBuilding } from '#lib/map-types';
import { animate } from 'motion';

const GLIDE_EASE = [0.22, 1, 0.36, 1] as const;
const INERTIA_FRICTION = 0.92; // per 16ms frame
const INERTIA_MIN_SPEED = 0.03; // px/ms

type PanSample = { x: number; y: number; t: number };

type GestureState =
  | {
      mode: 'pan';
      pointerId: number;
      moved: boolean;
      startX: number;
      startY: number;
      startViewBox: ViewBoxRect;
      samples: PanSample[];
    }
  | {
      mode: 'pinch';
      id1: number;
      id2: number;
      startP1: { x: number; y: number };
      startP2: { x: number; y: number };
      startViewBox: ViewBoxRect;
    };

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function clientToSvgPoint(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number,
  fallbackViewBox: ViewBoxRect,
): { x: number; y: number } | null {
  const ctm = typeof svg.getScreenCTM === 'function' ? svg.getScreenCTM() : null;
  if (ctm && ctm.a !== 0 && ctm.d !== 0) {
    try {
      const inv = ctm.inverse();
      return {
        x: clientX * inv.a + clientY * inv.c + inv.e,
        y: clientX * inv.b + clientY * inv.d + inv.f,
      };
    } catch {
      // Fall through to bounding rect calculation
    }
  }

  const rect = svg.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  return {
    x: fallbackViewBox.x + ((clientX - rect.left) / rect.width) * fallbackViewBox.width,
    y: fallbackViewBox.y + ((clientY - rect.top) / rect.height) * fallbackViewBox.height,
  };
}

export function createMapViewport() {
  let viewBox = $state<ViewBoxRect>(DEFAULT_MAP_VIEWBOX);
  let isDragging = $state(false);
  let svgEl: SVGSVGElement | undefined = $state();

  const activePointers = new Map<number, { x: number; y: number }>();
  let gesture: GestureState | null = null;
  let didGestureMove = false;
  let focusAnimation: ReturnType<typeof animate> | undefined;
  let targetViewBox: ViewBoxRect | null = null;
  let inertiaRaf: number | undefined;

  const isZoomed = $derived(viewBox.width < DEFAULT_MAP_VIEWBOX.width - 1);

  function stopMotion() {
    focusAnimation?.stop();
    focusAnimation = undefined;
    targetViewBox = null;
    if (inertiaRaf !== undefined) {
      cancelAnimationFrame(inertiaRaf);
      inertiaRaf = undefined;
    }
  }

  function updateViewBox(updater: ViewBoxRect | ((prev: ViewBoxRect) => ViewBoxRect)) {
    stopMotion();
    viewBox = typeof updater === 'function' ? updater(viewBox) : updater;
  }

  function glideTo(target: ViewBoxRect, duration: number) {
    stopMotion();
    targetViewBox = target;
    if (prefersReducedMotion()) {
      viewBox = target;
      targetViewBox = null;
      return;
    }
    const start = { ...viewBox };
    focusAnimation = animate(0, 1, {
      duration,
      ease: GLIDE_EASE,
      onUpdate: (progress) => {
        viewBox = {
          x: start.x + (target.x - start.x) * progress,
          y: start.y + (target.y - start.y) * progress,
          width: start.width + (target.width - start.width) * progress,
          height: start.height + (target.height - start.height) * progress,
        };
      },
      onComplete: () => {
        targetViewBox = null;
        focusAnimation = undefined;
      },
    });
  }

  function startInertia(vx: number, vy: number, rect: DOMRect) {
    if (prefersReducedMotion()) return;
    if (Math.hypot(vx, vy) < INERTIA_MIN_SPEED) return;

    let currentVx = vx;
    let currentVy = vy;
    let lastTime = performance.now();

    function step(now: number) {
      const dt = Math.min(Math.max(now - lastTime, 1), 64);
      lastTime = now;
      const dxPx = currentVx * dt;
      const dyPx = currentVy * dt;

      viewBox = computePanViewBox(viewBox, dxPx, dyPx, rect);

      const decay = Math.pow(INERTIA_FRICTION, dt / 16);
      currentVx *= decay;
      currentVy *= decay;

      if (Math.hypot(currentVx, currentVy) < INERTIA_MIN_SPEED) {
        inertiaRaf = undefined;
        return;
      }
      inertiaRaf = requestAnimationFrame(step);
    }

    inertiaRaf = requestAnimationFrame(step);
  }

  function attachWheelAndTouch(svg: SVGSVGElement): () => void {
    function handleWheel(event: WheelEvent) {
      event.preventDefault();
      const base = targetViewBox ?? viewBox;
      const normalizedDelta =
        event.deltaMode === 1 ? event.deltaY * 16 : event.deltaMode === 2 ? event.deltaY * 400 : event.deltaY;
      const factor = Math.min(Math.max(Math.exp(-normalizedDelta * 0.0022), 0.65), 1.55);
      const focal = clientToSvgPoint(svg, event.clientX, event.clientY, base);
      if (!focal) return;
      glideTo(computeZoomViewBox(base, factor, focal), 0.18);
    }

    function preventTouchScroll(event: TouchEvent) {
      event.preventDefault();
    }

    svg.addEventListener('wheel', handleWheel, { passive: false });
    svg.addEventListener('touchmove', preventTouchScroll, { passive: false });

    return () => {
      stopMotion();
      svg.removeEventListener('wheel', handleWheel);
      svg.removeEventListener('touchmove', preventTouchScroll);
    };
  }

  function handlePointerDown(event: PointerEvent) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    stopMotion();

    const now = performance.now();
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (activePointers.size === 1) {
      didGestureMove = false;
      gesture = {
        mode: 'pan',
        pointerId: event.pointerId,
        moved: false,
        startX: event.clientX,
        startY: event.clientY,
        startViewBox: viewBox,
        samples: [{ x: event.clientX, y: event.clientY, t: now }],
      };
      return;
    }

    if (activePointers.size === 2) {
      const [first, second] = Array.from(activePointers.entries());
      if (first && second) {
        didGestureMove = true;
        isDragging = true;
        gesture = {
          mode: 'pinch',
          id1: first[0],
          id2: second[0],
          startP1: { ...first[1] },
          startP2: { ...second[1] },
          startViewBox: viewBox,
        };
      }
    }
  }

  function handlePointerMove(event: PointerEvent) {
    const svg = svgEl;
    if (!svg || !activePointers.has(event.pointerId)) return;

    const now = performance.now();
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (!gesture) return;

    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    if (gesture.mode === 'pinch') {
      const cur1 = activePointers.get(gesture.id1);
      const cur2 = activePointers.get(gesture.id2);
      if (!cur1 || !cur2) return;

      updateViewBox(
        computePinchViewBox(
          gesture.startViewBox,
          rect,
          gesture.startP1,
          gesture.startP2,
          cur1,
          cur2,
        ),
      );
      return;
    }

    if (gesture.pointerId !== event.pointerId) return;

    const dxPx = event.clientX - gesture.startX;
    const dyPx = event.clientY - gesture.startY;
    if (!gesture.moved) {
      if (Math.hypot(dxPx, dyPx) < 4) return;
      gesture.moved = true;
      didGestureMove = true;
      isDragging = true;
      try {
        svg.setPointerCapture(event.pointerId);
      } catch {
        // Ignore if capture is unsupported on synthetic test event
      }
    }

    gesture.samples.push({ x: event.clientX, y: event.clientY, t: now });
    const cutoff = now - 100;
    while (gesture.samples.length > 2 && gesture.samples[0]!.t < cutoff) {
      gesture.samples.shift();
    }

    updateViewBox(computePanViewBox(gesture.startViewBox, dxPx, dyPx, rect));
  }

  function handlePointerEnd(event: PointerEvent) {
    const svg = svgEl;
    const finishedGesture = gesture;
    activePointers.delete(event.pointerId);

    if (svg) {
      try {
        if (svg.hasPointerCapture(event.pointerId)) {
          svg.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore if release fails
      }
    }

    const entries = Array.from(activePointers.entries());
    if (entries.length >= 2) {
      if (
        !gesture ||
        gesture.mode !== 'pinch' ||
        !activePointers.has(gesture.id1) ||
        !activePointers.has(gesture.id2)
      ) {
        const [first, second] = entries;
        if (first && second) {
          gesture = {
            mode: 'pinch',
            id1: first[0],
            id2: second[0],
            startP1: { ...first[1] },
            startP2: { ...second[1] },
            startViewBox: viewBox,
          };
        }
      }
      return;
    }

    if (entries.length === 1) {
      const [remaining] = entries;
      if (remaining) {
        gesture = {
          mode: 'pan',
          pointerId: remaining[0],
          moved: true,
          startX: remaining[1].x,
          startY: remaining[1].y,
          startViewBox: viewBox,
          samples: [{ x: remaining[1].x, y: remaining[1].y, t: performance.now() }],
        };
      }
      return;
    }

    gesture = null;
    isDragging = false;

    if (
      svg &&
      finishedGesture?.mode === 'pan' &&
      finishedGesture.moved &&
      finishedGesture.samples.length >= 2
    ) {
      const first = finishedGesture.samples[0]!;
      const last = finishedGesture.samples[finishedGesture.samples.length - 1]!;
      const dt = last.t - first.t;
      if (dt > 0 && performance.now() - last.t < 80) {
        const vx = (last.x - first.x) / dt;
        const vy = (last.y - first.y) / dt;
        const rect = svg.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          startInertia(vx, vy, rect);
        }
      }
    }

    queueMicrotask(() => {
      didGestureMove = false;
    });
  }

  function handlePointerLeave(event: PointerEvent) {
    if (!gesture || (gesture.mode === 'pan' && !gesture.moved)) {
      handlePointerEnd(event);
    }
  }

  function consumeDragClick(): boolean {
    if (!didGestureMove) return false;
    didGestureMove = false;
    return true;
  }

  function zoomIn() {
    glideTo(computeZoomViewBox(targetViewBox ?? viewBox, 1.35), 0.28);
  }

  function zoomOut() {
    glideTo(computeZoomViewBox(targetViewBox ?? viewBox, 1 / 1.35), 0.28);
  }

  function resetView() {
    glideTo(DEFAULT_MAP_VIEWBOX, 0.45);
  }

  function focusBuilding(building: Pick<CampusBuilding, 'center'>) {
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 1024;
    const offset = isDesktop
      ? { offsetXRatio: 0.14, offsetYRatio: 0 }
      : { offsetXRatio: 0, offsetYRatio: -0.16 };
    const target = focusBuildingViewBox(building, 480, offset);
    glideTo(target, 0.55);
  }

  return {
    get viewBox() {
      return viewBox;
    },
    get isDragging() {
      return isDragging;
    },
    get isZoomed() {
      return isZoomed;
    },
    get svgEl() {
      return svgEl;
    },
    set svgEl(el: SVGSVGElement | undefined) {
      svgEl = el;
    },
    attachWheelAndTouch,
    zoomIn,
    zoomOut,
    resetView,
    focusBuilding,
    consumeDragClick,
    handlePointerDown,
    handlePointerMove,
    handlePointerEnd,
    handlePointerLeave,
  };
}
