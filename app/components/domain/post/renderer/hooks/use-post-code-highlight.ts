import { useEffect, useMemo, useRef, useState } from 'react';

import type { requestCodeHighlight } from '~/lib/shiki/code-highlight-client';
import {
  canHighlightCode,
  getCodeHighlightKey,
  normalizeCodeLanguage,
} from '~/lib/shiki/code-highlight-config';

/** Server HTML is immediately usable; browser highlighting starts only when visible. */
export function usePostCodeHighlight({
  code,
  language,
  serverHtml,
  enabled,
  measurement,
}: {
  code: string;
  language?: string;
  serverHtml?: string;
  enabled: boolean;
  measurement: boolean;
}) {
  const contentRef = useRef<HTMLDivElement | null>(null);
  const normalizedLanguage = normalizeCodeLanguage(language);
  const eligible = enabled && canHighlightCode(code, normalizedLanguage);
  const key = useMemo(
    () => (eligible ? getCodeHighlightKey(code, normalizedLanguage) : ''),
    [code, normalizedLanguage, eligible],
  );
  const [result, setResult] = useState<{ key: string; html: string | null } | null>(null);
  const useServerHtml = enabled && !!serverHtml;
  const shouldRequest = eligible && !useServerHtml && !measurement;

  useEffect(() => {
    const node = contentRef.current;
    if (!shouldRequest || !node) return;

    let disposed = false;
    let started = false;
    let request: ReturnType<typeof requestCodeHighlight> | undefined;
    let observer: IntersectionObserver | undefined;

    const start = async () => {
      if (started || disposed) return;
      started = true;
      observer?.disconnect();
      try {
        const { requestCodeHighlight } =
          await import('~/lib/shiki/code-highlight-client');
        if (disposed) return;
        request = requestCodeHighlight(code, normalizedLanguage);
        const html = await request.promise;
        if (!disposed) setResult({ key, html });
      } catch {
        // A blocked worker or unavailable chunk must leave the original code readable.
        if (!disposed) setResult({ key, html: null });
      }
    };

    if (typeof IntersectionObserver === 'undefined') {
      void start();
    } else {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void start();
      });
      observer.observe(node);
    }

    return () => {
      disposed = true;
      observer?.disconnect();
      request?.cancel();
    };
  }, [code, key, normalizedLanguage, shouldRequest]);

  const html = useServerHtml
    ? serverHtml
    : enabled && result?.key === key
      ? result.html
      : null;

  return {
    contentRef,
    html,
    source: html ? (useServerHtml ? 'server' : 'client') : 'plain',
  };
}
