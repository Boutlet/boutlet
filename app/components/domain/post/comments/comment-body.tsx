import { useLayoutEffect, useRef, useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';

import { parseCommentMentions } from './comment-utils';

export function CommentBody({ content }: { content: string }) {
  const ui = useUiTranslation();
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const bodyRef = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const element = bodyRef.current;
    if (!element || expanded) return;
    const measure = () => setOverflowing(element.scrollHeight > element.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [content, expanded]);
  return (
    <div className="min-w-0">
      <p
        ref={bodyRef}
        className={`text-sm leading-6 wrap-anywhere whitespace-pre-wrap ${expanded ? '' : 'line-clamp-3'}`}
      >
        {parseCommentMentions(content).map((part, index) =>
          part.handle ? (
            <a
              key={index}
              href={`/@${encodeURIComponent(part.handle)}`}
              className="text-brand-text hover:underline"
            >
              {part.text}
            </a>
          ) : (
            part.text
          ),
        )}
      </p>
      {!expanded && overflowing && (
        <Button
          size="xs"
          appearance="ghost"
          className="mt-1 h-auto px-0 py-1"
          onClick={() => setExpanded(true)}
        >
          {ui('comments.readMore_5eec8')}
        </Button>
      )}
    </div>
  );
}
