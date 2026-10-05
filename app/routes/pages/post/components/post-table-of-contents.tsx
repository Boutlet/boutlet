import { type MouseEvent, type RefObject, useMemo } from 'react';
import { cn } from 'tailwind-variants';

import type { SafePost } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import { normalizePostLocale } from '~/common/utils/post-localization';
import { getPostTextLanguage } from '~/components/domain/post/renderer/components/post-content-language-context';
import type { RenderPaywallsByKey } from '~/components/domain/post/renderer/types/post-renderer.types';
import {
  getPostContentTranslation,
  type PostDocumentI18nByBlockId,
  resolveEffectiveI18nLocale,
} from '~/components/domain/post/renderer/utils/post-document-i18n';
import {
  applyI18nPlainTextToInlineNodes,
  useResolveInlineI18n,
} from '~/components/domain/post/renderer/utils/post-inline-i18n';
import { useUiTranslation } from '~/lib/i18n';
import {
  buildPostOutline,
  getPostOutlineText,
  type PostOutlineEntry,
} from '~/lib/posts/post-outline';
import { usePostOriginal } from '~/stores/use-post-translation-view';

import { usePostActiveHeading } from './use-post-active-heading';

export function PostTableOfContents({
  post,
  language,
  paywallsByKey,
  contentRef,
}: {
  post: Pick<SafePost, 'id' | 'document' | 'lang'>;
  language: string;
  paywallsByKey?: RenderPaywallsByKey;
  contentRef: RefObject<HTMLDivElement | null>;
}) {
  const ui = useUiTranslation();
  const document = post.document?.structure as unknown as PostDocumentV1 | undefined;
  const entries = useMemo(
    () => buildPostOutline(document, paywallsByKey),
    [document, paywallsByKey],
  );
  const { showOriginal: localOriginal } = usePostOriginal(post.id, language);
  const showOriginal = normalizePostLocale(post.lang) ? false : localOriginal;
  const translation = getPostContentTranslation(post, language, showOriginal);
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
              <PostOutlineTitle
                entry={entry}
                translation={{
                  ...translation,
                  byBlockId:
                    (entry.paywallKey
                      ? (paywallsByKey?.[entry.paywallKey]?.i18nByBlockId as
                          | PostDocumentI18nByBlockId
                          | null
                          | undefined)
                      : undefined) ?? translation.byBlockId,
                }}
              />
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function PostOutlineTitle({
  entry,
  translation,
}: {
  entry: PostOutlineEntry;
  translation: ReturnType<typeof getPostContentTranslation>;
}) {
  const resolved = useResolveInlineI18n({
    i18nByBlockId: translation.byBlockId,
    blockId: entry.blockId,
    key: 'content',
    locale: resolveEffectiveI18nLocale({
      postLang: translation.postLang,
      i18nLocale: translation.locale,
    }),
    sourceNodes: entry.sourceNodes,
  });
  // Match the body while keeping links and mentions as text inside this anchor.
  const nodes =
    resolved.localizedNodes ??
    (resolved.plainText
      ? applyI18nPlainTextToInlineNodes(entry.sourceNodes, resolved.plainText)
      : null) ??
    entry.sourceNodes;
  return (
    <span
      lang={getPostTextLanguage(
        translation.postLang,
        translation.locale,
        Boolean(resolved.localizedNodes || resolved.plainText),
      )}
    >
      {getPostOutlineText(nodes) || entry.title}
    </span>
  );
}
