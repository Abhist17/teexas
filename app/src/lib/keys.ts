/**
 * Whether a keypress should be left alone by the table's single-key shortcuts.
 * Browser shortcuts (Ctrl/Cmd+C, Cmd+R, Cmd+F…) must never fold, call or
 * raise; neither should typing in a field, a held-down key, or a keypress
 * while a dialog is open.
 */
export function ignoreShortcut(e: KeyboardEvent) {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return true;
  const t = e.target as HTMLElement | null;
  if (t) {
    const tag = t.tagName;
    const typing =
      tag === "TEXTAREA" ||
      tag === "SELECT" ||
      t.isContentEditable ||
      (tag === "INPUT" && !["range", "checkbox", "radio", "button"].includes((t as HTMLInputElement).type));
    if (typing) return true;
  }
  return !!document.querySelector('[aria-modal="true"]');
}
