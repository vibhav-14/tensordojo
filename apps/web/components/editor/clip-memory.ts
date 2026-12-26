// What the contest editor remembers of its own copies. Apart from locked.ts so that the contest
// layout, which holds the memory, does not load CodeMirror.

/** Windows and old Mac line endings become "\n", so a copy compares equal after the clipboard. */
export function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

/** Copies remembered per memory. A clipboard history (Win+V) brings back older ones too. */
export const MAX_REMEMBERED_COPIES = 25;

/** What the contest editor recently put on the clipboard (copy or cut). */
export interface ClipMemory {
  remember(text: string): void;
  /** Whether `text` is one of the recent copies. */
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

/** The newest `MAX_REMEMBERED_COPIES` of `prints`, each once, newest first. */
const newest = (prints: string[]) => [...new Set(prints)].slice(0, MAX_REMEMBERED_COPIES);

function readStored(storageKey: string): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    return Array.isArray(stored) ? stored.filter((print) => typeof print === "string") : [];
  } catch {
    return [];
  }
}

/**
 * With a `storageKey`, tabs share the memory and it survives a reload: two problems open side by
 * side are one contest. Only hashes are stored, never the text. Storage is read at every check,
 * since another tab may have copied since the last one.
 */
export function createClipMemory(storageKey?: string): ClipMemory {
  // Also what is left when storage is blocked or full.
  let own: string[] = [];
  const known = () => (storageKey ? newest([...own, ...readStored(storageKey)]) : own);
  return {
    remember(text) {
      own = newest([fingerprint(normalizeLineEndings(text)), ...known()]);
      if (!storageKey) return;
      try {
        localStorage.setItem(storageKey, JSON.stringify(own));
      } catch {
        // The memory then lasts until the problem's page is left.
      }
    },
    isOwn: (text) => known().includes(fingerprint(normalizeLineEndings(text))),
  };
}
