import { type MouseEvent, type RefObject, useMemo } from 'react';
import { cn } from 'tailwind-variants';

import type { SafePost } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import type { RenderPaywallsByKey } from '~/components/domain/post/renderer/types/post-renderer.types';
import { useUiTranslation } from '~/lib/i18n';
import { buildPostOutline, type PostOutlineEntry } from '~/lib/posts/post-outline';

import { usePostActiveHeading } from './use-post-active-heading';

export function PostTableOfContents({
  post,
  paywallsByKey,
  contentRef,
}: {
  post: Pick<SafePost, 'document'>;
  paywallsByKey?: RenderPaywallsByKey;
  contentRef: RefObject<HTMLDivElement | null>;
}) {
  const ui = useUiTranslation();
  const document = post.document?.structure as unknown as PostDocumentV1 | undefined;
  const entries = useMemo(
    () => buildPostOutline(document, paywallsByKey),
    [document, paywallsByKey],
  );
  const activeBlockId = usePostActiveHeading(entries, contentRef);
  if (entries.length === 0) return null;

  const navigateToHeading = (
    event: MouseEvent<HTMLAnchorElement>,
    entry: PostOutlineEntry,
  ) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    // Scope to the actual post body; a comment dialog can render the same anchors.
    const heading = contentRef.current?.querySelector<HTMLElement>(
      `[data-post-block-id="${CSS.escape(entry.blockId)}"] #${CSS.escape(entry.anchorId)}`,
    );
    if (!heading) return;
    event.preventDefault();
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({
      block: 'start',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  };

  return (
    <nav
      aria-label={ui('posts.onThisPage_4d00f')}
      className="border-l-2 border-border-subtle"
    >
      <ol className="space-y-1">
        {entries.map((entry) => (
          <li key={entry.blockId}>
            <a
              href={`#${encodeURIComponent(entry.anchorId)}`}
              onClick={(event) => navigateToHeading(event, entry)}
              aria-current={entry.blockId === activeBlockId ? 'location' : undefined}
              className={cn(
                'block rounded-r-md py-1.5 pr-2 text-sm leading-relaxed wrap-break-word transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                entry.blockId === activeBlockId
                  ? 'text-foreground'
                  : 'text-muted-foreground',
              )}
              style={{ paddingInlineStart: `${16 + entry.depth * 16}px` }}
            >
              {entry.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
