import { useEffect, useId, useRef, useState } from 'react';
import { cn } from 'tailwind-variants';

import { getPostTextLanguage } from '~/components/domain/post/renderer/components/post-content-language-context';
import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';
import type { getPostBoutBody } from '~/lib/posts/post-bout-presentation';

/** Bout copy is plain text and expands independently from its quoted original Post. */
export function PostBoutBodyPreview({
  body,
  expanded,
  onExpandedChange,
}: {
  body: NonNullable<ReturnType<typeof getPostBoutBody>>;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
}) {
  const ui = useUiTranslation();
  const contentId = useId();
  const contentRef = useRef<HTMLDivElement>(null);
  const [truncated, setTruncated] = useState(false);
  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const measure = () =>
      setTruncated(
        !expanded &&
          Array.from(content.children).some(
            (child) => child.scrollHeight > child.clientHeight + 1,
          ),
      );
    const frame = requestAnimationFrame(measure);
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(content);
    for (const child of content.children) observer?.observe(child);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [body.title, body.summary, expanded]);
  return (
    <div
      data-slot="post-bout-body"
      data-expanded={expanded}
      lang={body.lang ? getPostTextLanguage(body.lang) : undefined}
      className="space-y-2"
    >
      <div ref={contentRef} id={contentId} className="space-y-2">
        {body.title && (
          <h2
            className={cn(
              'text-lg leading-snug font-semibold tracking-tight wrap-anywhere',
              !expanded && 'line-clamp-3',
            )}
          >
            {body.title}
          </h2>
        )}
        {body.summary && (
          <p
            className={cn(
              'text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap text-foreground/75',
              !expanded && 'line-clamp-3',
            )}
          >
            {body.summary}
          </p>
        )}
      </div>
      {!expanded && truncated && (
        <Button
          appearance="ghost"
          tone="brand"
          size="sm"
          className="mt-1 -ml-3"
          data-no-post-open
          aria-expanded={false}
          aria-controls={contentId}
          onClick={(event) => {
            event.stopPropagation();
            event.preventDefault();
            onExpandedChange(true);
          }}
        >
          {ui('posts.readMore_5eec8')}
        </Button>
      )}
    </div>
  );
}
