import { type ReactNode, useState } from 'react';

import type { SafePost } from '~/common/types/data.types';
import { BoutIcon, MissionIcon, SignalIcon, ThreadIcon } from '~/components/icons';
import { getLocalizedChannelName } from '~/lib/channels/channel-presentation';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import {
  getPostAuthorPresentation,
  getPostBoutQuote,
} from '~/lib/posts/post-bout-presentation';

import { PostBoutBadges } from './post-bout-badges';
import { PostItemContent, type PostItemContentProps } from './post-item-content';
import { PostItemAuthorAvatar, PostItemHeader } from './post-item-header';
import { PostQuotePreview } from './post-quote-preview';

/** The source and current header form a thread; the representative body keeps the full width. */
export function PostDetailThreadContent(props: PostItemContentProps) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const { post, headerActions, seoSnapshotAt } = props;
  const [fallbackSnapshotAt] = useState(Date.now);
  const context = post.boutContext;
  if (!context) return <PostItemContent {...props} />;
  const quote = getPostBoutQuote(post);
  const showAuthor = getPostAuthorPresentation(post) === 'PROFILE';
  const detailHeader = (
    <PostDetailHeader
      post={post}
      language={language}
      snapshotAt={seoSnapshotAt ?? fallbackSnapshotAt}
      threaded={!!quote}
      actions={headerActions}
    />
  );
  const content = <PostItemContent {...props} header={quote ? false : detailHeader} />;
  if (!quote) return <div className="min-w-0 space-y-5">{content}</div>;

  return (
    <>
      <section
        data-slot="post-detail-thread"
        aria-label={ui('posts.boutContext')}
        className="grid min-w-0 grid-cols-[2rem_minmax(0,1fr)] gap-x-3 gap-y-6 t:gap-x-4"
      >
        <div className="relative flex justify-center" aria-hidden="true">
          <span
            data-slot="post-detail-thread-line"
            className="absolute top-8 -bottom-6 left-1/2 w-0.5 -translate-x-1/2 bg-border-subtle"
          />
          <ThreadMarker kind={quote.kind} />
        </div>
        <div data-slot="post-detail-reference" className="min-w-0">
          <PostQuotePreview quote={quote} />
        </div>
        <div
          data-slot="post-detail-speaker-marker"
          data-author-presentation={showAuthor ? 'PROFILE' : 'NONE'}
          className="flex items-start justify-center"
          aria-hidden="true"
        >
          {showAuthor ? (
            <PostItemAuthorAvatar author={post.author} />
          ) : (
            <ThreadMarker kind={context.role} />
          )}
        </div>
        {detailHeader}
      </section>
      <div data-slot="post-detail-thread-body" className="min-w-0 space-y-5">
        {content}
      </div>
    </>
  );
}

function PostDetailHeader({
  post,
  language,
  snapshotAt,
  threaded,
  actions,
}: {
  post: SafePost;
  language: string;
  snapshotAt: number;
  threaded: boolean;
  actions?: ReactNode;
}) {
  const showAuthor = getPostAuthorPresentation(post) === 'PROFILE';
  const attribution = showAuthor ? (
    <PostItemHeader post={post} language={language} showAvatar={!threaded} />
  ) : post.channel ? (
    <p className="truncate text-xs text-muted-foreground">
      {getLocalizedChannelName(post.channel, language)}
    </p>
  ) : null;
  return (
    <div
      data-slot="post-detail-header"
      data-author-presentation={showAuthor ? 'PROFILE' : 'NONE'}
      className="space-y-3"
    >
      {threaded && attribution}
      <PostBoutBadges
        context={post.boutContext}
        snapshotAt={snapshotAt}
        actions={actions}
        presentation={threaded ? 'text' : 'badge'}
      />
      {!threaded && attribution}
    </div>
  );
}

function ThreadMarker({ kind }: { kind: 'POST' | 'BOUT' | 'MISSION' | 'SIGNAL' }) {
  const RoleIcon =
    kind === 'BOUT'
      ? BoutIcon
      : kind === 'MISSION'
        ? MissionIcon
        : kind === 'SIGNAL'
          ? SignalIcon
          : ThreadIcon;
  return (
    <span className="relative flex size-8 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-background text-muted-foreground">
      <RoleIcon className="size-4" />
    </span>
  );
}
