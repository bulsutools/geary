import { animate } from 'motion';

/** Animate native details without hiding its contents before the exit finishes. */
export function animatedDetails(details: HTMLDetailsElement) {
  const summary = details.querySelector('summary');
  const content = details.querySelector<HTMLElement>('[data-animated-menu]');
  if (!summary || !content) return;
  let closing = false;
  let animation: ReturnType<typeof animate> | undefined;
  let revision = 0;

  function setOpen(open: boolean) {
    const wasClosed = !details.open;
    const currentRevision = ++revision;
    animation?.stop();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (open) {
      closing = false;
      details.open = true;
      if (!reduced) {
        animation = animate(content!, wasClosed
          ? { opacity: [0, 1], scale: [0.97, 1] }
          : { opacity: 1, scale: 1 }, { duration: 0.2, ease: 'easeOut' });
      }
      else {
        content!.style.removeProperty('opacity');
        content!.style.removeProperty('transform');
      }
    } else if (reduced) {
      closing = false;
      details.open = false;
    } else {
      closing = true;
      animation = animate(content!, { opacity: 0, scale: 0.97 }, { duration: 0.15, ease: 'easeIn' });
      void animation.then(() => {
        if (revision !== currentRevision) return;
        details.open = false;
        closing = false;
        content!.style.removeProperty('opacity');
        content!.style.removeProperty('transform');
      });
    }
  }
  function onClick(event: MouseEvent) {
    event.preventDefault();
    if (!details.open) setOpen(true);
    else setOpen(closing);
  }
  function onClose() { if (details.open) setOpen(false); }
  function onReset() {
    revision++;
    animation?.stop();
    closing = false;
    details.open = false;
    content!.style.removeProperty('opacity');
    content!.style.removeProperty('transform');
  }
  summary.addEventListener('click', onClick);
  details.addEventListener('animated-menu-close', onClose);
  details.addEventListener('animated-menu-reset', onReset);
  return { destroy() { revision++; animation?.stop(); summary.removeEventListener('click', onClick); details.removeEventListener('animated-menu-close', onClose); details.removeEventListener('animated-menu-reset', onReset); } };
}
