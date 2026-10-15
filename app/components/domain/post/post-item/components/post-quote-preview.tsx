import { type ReactNode, useState } from 'react';
import { Blurhash } from 'react-blurhash';
import { Link } from 'react-router';

import { normalizePostLocale } from '~/common/utils/post-localization';
import { getPostTextLanguage } from '~/components/domain/post/renderer/components/post-content-language-context';
import { BoutIcon, MissionIcon, SignalIcon } from '~/components/icons';
import { LazyImage } from '~/components/ui/patterns/lazy-image';
import { Avatar } from '~/components/ui/primitives/avatar';
import { getTimeAgo } from '~/lib/date';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import {
  getPostBoutContextPath,
  getPostQuoteAuthorPresentation,
  type PostBoutQuote,
} from '~/lib/posts/post-bout-presentation';

import { getPostArticlePreview, localizedText } from '../utils/post-article-preview';

/** A single source preview; its document, engagement and relationships stay on detail. */
export function PostQuotePreview({
  quote,
  showRoleIcon = false,
  roleAccessory,
}: {
  quote: PostBoutQuote;
  showRoleIcon?: boolean;
  /** Interactive compose controls stay outside the source Post link. */
  roleAccessory?: ReactNode;
}) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const className =
    'block min-w-0 space-y-2.5 overflow-hidden rounded-xl border border-border-subtle bg-neutral-soft/40 p-3 text-left';
  // Never render inaccessible metadata, even if a stale payload still contains it.
  if (quote.accessStatus === 'UNAVAILABLE')
    return (
      <div
        data-slot="post-bout-quote"
        data-quote-access="unavailable"
        data-no-post-open
        className={className}
      >
        <p className="text-xs font-medium text-muted-foreground">
          {ui('posts.quoteContext')}
        </p>
        <p className="text-sm text-muted-foreground">
          {ui('posts.quoteContentUnavailable')}
        </p>
      </div>
    );
  const roleLabel =
    quote.kind === 'BOUT'
      ? ui('posts.boutRoleTopic')
      : quote.kind === 'MISSION'
        ? ui('posts.boutRoleMission')
        : quote.kind === 'SIGNAL'
          ? ui('posts.boutRoleSignal')
          : null;
  const RoleIcon =
    quote.kind === 'BOUT'
      ? BoutIcon
      : quote.kind === 'MISSION'
        ? MissionIcon
        : SignalIcon;
  const { title, description: preview } = getPostArticlePreview(quote, language);
  const translationLanguage =
    normalizePostLocale(quote.lang) === normalizePostLocale(language) ? null : language;
  const titleTranslated =
    !!quote.title?.trim() && !!localizedText(quote.i18n?.title, translationLanguage);
  const previewTranslated =
    !!quote.previewText?.trim() &&
    !!localizedText(quote.i18n?.previewText, translationLanguage);
  const author =
    getPostQuoteAuthorPresentation(quote) === 'PROFILE' ? quote.author : null;
  const authorName =
    author?.displayName.trim() || (author?.handle ? `@${author.handle}` : null);
  const publishedAt =
    quote.publishedAt && Number.isFinite(Date.parse(quote.publishedAt))
      ? quote.publishedAt
      : null;
  const thumbnail = quote.thumbnail;
  const identity = (
    <>
      {roleLabel && (
        <span
          data-slot="post-bout-quote-role"
          className="inline-flex shrink-0 items-center gap-1 font-normal"
        >
          {showRoleIcon && <RoleIcon aria-hidden="true" className="size-3.5" />}
          {roleLabel}
        </span>
      )}
      {roleAccessory}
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
    </>
  );
  const composeHeader = showRoleIcon || !!roleAccessory;
  const header = (authorName || roleLabel || publishedAt || roleAccessory) && (
    <div
      className={
        composeHeader
          ? 'flex min-w-0 items-center gap-2 text-xs text-muted-foreground'
          : 'flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground'
      }
    >
      {composeHeader ? (
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
          {identity}
        </div>
      ) : (
        identity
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
  );
  const body = (
    <div className="flex min-w-0 items-start gap-3">
      <div className="min-w-0 flex-1 space-y-1.5">
        {title && (
          <p
            lang={getPostTextLanguage(quote.lang, language, titleTranslated) || undefined}
            className="line-clamp-2 text-sm leading-relaxed font-medium wrap-anywhere"
          >
            {title}
          </p>
        )}
        {preview && (
          <p
            lang={
              getPostTextLanguage(quote.lang, language, previewTranslated) || undefined
            }
            className="line-clamp-2 text-xs leading-relaxed wrap-anywhere text-muted-foreground"
          >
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
  );
  if (roleAccessory)
    return (
      <div
        data-slot="post-bout-quote"
        data-quote-kind={quote.kind}
        data-no-post-open
        className={`${className} relative`}
      >
        {header}
        {quote.id ? (
          <Link
            to={getPostBoutContextPath({ id: quote.id })}
            className="block rounded-sm outline-none before:absolute before:inset-0 before:rounded-xl before:content-[''] hover:before:ring-1 hover:before:ring-brand-text/50 focus-visible:before:ring-2 focus-visible:before:ring-focus"
          >
            {body}
          </Link>
        ) : (
          body
        )}
      </div>
    );
  return quote.id ? (
    <Link
      data-slot="post-bout-quote"
      data-quote-kind={quote.kind}
      data-no-post-open
      to={getPostBoutContextPath({ id: quote.id })}
      className={`${className} outline-none hover:border-brand-text/50 focus-visible:ring-2 focus-visible:ring-focus`}
    >
      {header}
      {body}
    </Link>
  ) : (
    <div
      data-slot="post-bout-quote"
      data-quote-kind={quote.kind}
      data-no-post-open
      className={className}
    >
      {header}
      {body}
    </div>
  );
}
