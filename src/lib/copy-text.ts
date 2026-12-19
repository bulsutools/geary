export async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for non-HTTPS origins or restricted contexts
    }
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  ta.style.pointerEvents = 'none';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try {
    const legacyCopy = (document as unknown as { execCommand?: (cmd: string) => boolean })
      .execCommand;
    ok = typeof legacyCopy === 'function' ? legacyCopy.call(document, 'copy') : false;
  } catch {
    ok = false;
  }
  document.body.removeChild(ta);
  return ok;
}
