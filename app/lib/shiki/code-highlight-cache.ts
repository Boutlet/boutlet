import {
  canHighlightCode,
  getCodeHighlightKey,
  normalizeCodeLanguage,
} from './code-highlight-config';

type Highlight = (code: string, language?: string) => Promise<string | null>;

type CodeHighlightCacheOptions = {
  highlight: Highlight;
  maxEntries?: number;
  maxBytes?: number;
  maxPending?: number;
};

/** Process-local LRU. Account for both key and HTML, and bound waiting jobs as well as results. */
export function createCodeHighlightCache({
  highlight,
  maxEntries = 128,
  maxBytes = 8 * 1024 * 1024,
  maxPending = 64,
}: CodeHighlightCacheOptions): Highlight {
  const results = new Map<string, { html: string; bytes: number }>();
  const pending = new Map<string, Promise<string | null>>();
  let totalBytes = 0;

  return (code, language) => {
    if (!canHighlightCode(code, language)) return Promise.resolve(null);
    const key = getCodeHighlightKey(code, language);
    const cached = results.get(key);
    if (cached) {
      results.delete(key);
      results.set(key, cached);
      return Promise.resolve(cached.html);
    }
    const running = pending.get(key);
    if (running) return running;
    if (pending.size >= maxPending) return Promise.resolve(null);

    const task = Promise.resolve()
      .then(() => highlight(code, normalizeCodeLanguage(language)))
      .then((html) => {
        if (!html) return null;
        const bytes = (key.length + html.length) * 2;
        if (maxEntries > 0 && bytes <= maxBytes) {
          while (results.size >= maxEntries || totalBytes + bytes > maxBytes) {
            const oldestKey = results.keys().next().value;
            if (oldestKey === undefined) break;
            totalBytes -= results.get(oldestKey)!.bytes;
            results.delete(oldestKey);
          }
          results.set(key, { html, bytes });
          totalBytes += bytes;
        }
        return html;
      })
      .finally(() => pending.delete(key));
    pending.set(key, task);
    return task;
  };
}
