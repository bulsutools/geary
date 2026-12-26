import { beforeNavigate } from '$app/navigation';
import { onMount } from 'svelte';

export const UNSAVED_CHANGES_MESSAGE = 'You have unsaved changes. Leave this page and discard them?';

/**
 * Guard both SvelteKit client navigation and browser tab close/reload when a page has unsaved edits.
 */
export function useUnsavedChangesGuard(
  isDirty: () => boolean,
  options?: { isBypassed?: () => boolean; message?: string },
) {
  const message = options?.message ?? UNSAVED_CHANGES_MESSAGE;
  const shouldBlock = () => isDirty() && !(options?.isBypassed?.() ?? false);

  beforeNavigate(({ cancel, type }) => {
    if (!shouldBlock()) return;
    if (type === 'leave') {
      cancel();
      return;
    }
    if (typeof window !== 'undefined' && !window.confirm(message)) {
      cancel();
    }
  });

  onMount(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!shouldBlock()) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  });
}
