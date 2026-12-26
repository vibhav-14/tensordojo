// What the contest editor remembers of its own copies. Apart from locked.ts so that the contest
// layout, which holds the memory, does not load CodeMirror.

/** Windows and old Mac line endings become "\n", so a copy compares equal after the clipboard. */
export function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

/**
 * What the contest editor last put on the clipboard (copy or cut). Only the latest matters: the
 * system clipboard holds one thing, so an older copy can only come back by copying it again.
 */
export interface ClipMemory {
  remember(text: string): void;
  /** Whether `text` is what was last copied or cut. */
  isOwn(text: string): boolean;
}

/** A 53-bit hash (cyrb53) and the length: enough to recognise a text without keeping it. */
function fingerprint(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${text.length}:${4294967296 * (2097151 & h2) + (h1 >>> 0)}`;
}

/** With a `storageKey`, the memory survives a reload of the tab (as a hash, not the text). */
export function createClipMemory(storageKey?: string): ClipMemory {
  let last: string | null = null;
  const restore = () => {
    if (!storageKey) return null;
    try {
      return sessionStorage.getItem(storageKey);
    } catch {
      return null;
    }
  };
  return {
    remember(text) {
      last = fingerprint(normalizeLineEndings(text));
      if (!storageKey) return;
      try {
        sessionStorage.setItem(storageKey, last);
      } catch {
        // Storage blocked or full: the memory lasts until the page is left.
      }
    },
    isOwn(text) {
      last ??= restore();
      return last === fingerprint(normalizeLineEndings(text));
    },
  };
}
