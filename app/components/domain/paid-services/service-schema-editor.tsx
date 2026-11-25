import {
  type CSSProperties,
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { cn } from 'tailwind-variants';

import { canHighlightCode } from '~/lib/shiki/code-highlight-config';
import type { Highlighter } from '~/lib/shiki/shiki.bundle';

function useJsonTokens(value: string, composing: boolean) {
  const [highlighter, setHighlighter] = useState<Highlighter>();
  useEffect(() => {
    let disposed = false;
    void import('~/lib/shiki/shiki.bundle')
      .then(({ getSingletonHighlighter }) =>
        getSingletonHighlighter({
          langs: ['json'],
          themes: ['one-light', 'tokyo-night'],
        }),
      )
      .then((loaded) => {
        if (!disposed) setHighlighter(loaded);
      })
      .catch(() => {
        // The textarea remains editable when highlighting cannot load.
      });
    return () => {
      disposed = true;
    };
  }, []);

  return useMemo(() => {
    if (!highlighter || composing || !canHighlightCode(value, 'json')) return null;
    // A textarea displays every line break as LF. Keep its underlying value as supplied.
    const code = value.replace(/\r\n?/g, '\n');
    try {
      const { tokens } = highlighter.codeToTokens(code, {
        lang: 'json',
        themes: { light: 'one-light', dark: 'tokyo-night' },
        defaultColor: false,
      });
      const rendered = tokens.map((line) => line.map(({ content }) => content).join(''));
      return rendered.join('\n') === code ? tokens : null;
    } catch {
      return null;
    }
  }, [composing, highlighter, value]);
}

export function ServiceSchemaEditor({
  label,
  value,
  onChange,
  errorId,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  errorId?: string;
}) {
  const [composing, setComposing] = useState(false);
  const tokens = useJsonTokens(value, composing);
  const input = useRef<HTMLTextAreaElement>(null);
  const mirror = useRef<HTMLPreElement>(null);

  function syncHighlightScroll() {
    if (input.current && mirror.current) {
      const { scrollLeft, scrollTop } = input.current;
      mirror.current.style.transform = `translate(${-scrollLeft}px, ${-scrollTop}px)`;
    }
  }

  useLayoutEffect(syncHighlightScroll, [tokens]);

  return (
    <div
      className={cn(
        'min-w-0 overflow-hidden rounded-xl border bg-surface focus-within:ring-[3px] focus-within:ring-brand-ring forced-colors:focus-within:outline-2',
        errorId ? 'border-danger/50' : 'border-border',
      )}
    >
      <div className="border-b border-border px-3 py-2.5 text-xs text-muted-foreground">
        JSON
      </div>
      <div dir="ltr" className="relative">
        {tokens && (
          <div
            aria-hidden="true"
            className="post-code-content pointer-events-none absolute inset-0 overflow-hidden select-none forced-colors:hidden"
          >
            <pre ref={mirror} className="shiki [font-variant-ligatures:none]">
              <code>
                {tokens.map((line, index) => (
                  <Fragment key={index}>
                    {index > 0 && '\n'}
                    {line.map((token) => (
                      <span key={token.offset} style={token.htmlStyle as CSSProperties}>
                        {token.content}
                      </span>
                    ))}
                  </Fragment>
                ))}
              </code>
            </pre>
          </div>
        )}
        <textarea
          ref={input}
          aria-label={label}
          aria-invalid={errorId ? true : undefined}
          aria-describedby={errorId}
          value={value}
          rows={14}
          wrap="off"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          className={cn(
            'post-code-content relative block min-h-32 w-full resize-y overflow-auto border-0 bg-transparent p-4 text-[13.5px] leading-[1.65] whitespace-pre [tab-size:2] caret-foreground outline-none [font-variant-ligatures:none] selection:bg-brand-soft selection:text-foreground forced-colors:text-[CanvasText]',
            tokens ? 'text-transparent' : 'text-foreground',
          )}
          onChange={(event) => onChange(event.target.value)}
          onScroll={syncHighlightScroll}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={() => setComposing(false)}
        />
      </div>
    </div>
  );
}
