import { useState } from 'react';
import { Blurhash } from 'react-blurhash';
import { Link } from 'react-router';

import { getPostTextLanguage } from '~/components/domain/post/renderer/components/post-content-language-context';
import { LazyImage } from '~/components/ui/patterns/lazy-image';
import { Avatar } from '~/components/ui/primitives/avatar';
import { getTimeAgo } from '~/lib/date';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import {
  getPostBoutContextPath,
  getPostQuoteAuthorPresentation,
  type PostBoutQuote,
} from '~/lib/posts/post-bout-presentation';

/** A single source preview; its document, engagement and relationships stay on detail. */
export function PostQuotePreview({ quote }: { quote: PostBoutQuote }) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const roleLabel =
    quote.kind === 'BOUT'
      ? ui('posts.boutRoleTopic')
      : quote.kind === 'MISSION'
        ? ui('posts.boutRoleMission')
        : quote.kind === 'SIGNAL'
          ? ui('posts.boutRoleSignal')
          : null;
  const title = quote.title?.trim();
  const preview = quote.previewText?.trim();
  const author =
    getPostQuoteAuthorPresentation(quote) === 'PROFILE' ? quote.author : null;
  const authorName =
    author?.displayName.trim() || (author?.handle ? `@${author.handle}` : null);
  const publishedAt =
    quote.publishedAt && Number.isFinite(Date.parse(quote.publishedAt))
      ? quote.publishedAt
      : null;
  const thumbnail = quote.thumbnail;
  const className =
    'block min-w-0 space-y-2.5 overflow-hidden rounded-xl border border-border-subtle bg-neutral-soft/40 p-3 text-left';
  const content = (
    <>
      {(authorName || roleLabel || publishedAt) && (
        <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          {roleLabel && (
            <span data-slot="post-bout-quote-role" className="shrink-0 font-normal">
              {roleLabel}
            </span>
          )}
          {authorName && (
            <>
              <Avatar
                size="2xs"
                src={author?.avatarUrl || undefined}
                alt=""
                fallback={authorName.slice(0, 1)}
                aria-hidden="true"
              />
              <span className="min-w-0 truncate font-medium text-foreground">
                {authorName}
              </span>
            </>
          )}
          {publishedAt && (
            <time
              dateTime={publishedAt}
              suppressHydrationWarning
              className="ml-auto shrink-0 text-[0.6875rem] whitespace-nowrap"
            >
              {getTimeAgo(publishedAt, language)}
            </time>
          )}
        </div>
      )}
      <div
        lang={quote.lang ? getPostTextLanguage(quote.lang) : undefined}
        className="flex min-w-0 items-start gap-3"
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          {title && (
            <p className="line-clamp-2 text-sm leading-relaxed font-medium wrap-anywhere">
              {title}
            </p>
          )}
          {preview && (
            <p className="line-clamp-2 text-xs leading-relaxed wrap-anywhere text-muted-foreground">
              {preview}
            </p>
          )}
          {!title && !preview && <p className="text-sm">{ui('posts.viewPost_40a36')}</p>}
        </div>
        {thumbnail?.url && thumbnail.url !== failedImage && (
          <LazyImage
            src={thumbnail.url}
            alt=""
            width={72}
            height={78}
            className="h-19.5 w-18 shrink-0 rounded-md bg-muted"
            imageClassName="object-cover"
            placeholder={
              thumbnail.blurhash ? (
                <Blurhash hash={thumbnail.blurhash} width="100%" height="100%" />
              ) : undefined
            }
            onStatusChange={(status) => {
              if (status === 'error') setFailedImage(thumbnail.url);
            }}
          />
        )}
      </div>
    </>
  );
  return quote.id ? (
    <Link
      data-slot="post-bout-quote"
      data-quote-kind={quote.kind}
      data-no-post-open
      to={getPostBoutContextPath({ id: quote.id })}
      className={`${className} outline-none hover:border-brand-text/50 focus-visible:ring-2 focus-visible:ring-focus`}
    >
      {content}
    </Link>
  ) : (
    <div
      data-slot="post-bout-quote"
      data-quote-kind={quote.kind}
      data-no-post-open
      className={className}
    >
      {content}
    </div>
  );
}
