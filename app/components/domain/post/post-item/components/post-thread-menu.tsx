import { useRef, useState } from 'react';
import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { QuoteIcon, SignalIcon, ThreadIcon } from '~/components/icons';
import { AnimatedCount } from '~/components/ui/animated/animated-count/animated-count';
import { Button } from '~/components/ui/primitives/button';
import {
  Menu,
  MenuLinkItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuSeparator,
  MenuTrigger,
} from '~/components/ui/primitives/menu';
import { useUiTranslation } from '~/lib/i18n';
import { getCountFormatter, normalizeCount } from '~/lib/numbers/format-count';
import { connectedPostsPath } from '~/lib/posts/post-connections';
import { getPostContinuation } from '~/lib/posts/post-continuation';

import { postActionClassName } from './post-reaction-button';

/** Every published Post can continue through participation or a direct quote. */
export function PostThreadMenu({
  post,
  language,
}: {
  post: Pick<SafePost, 'boutContext' | 'connectedPostCount'> &
    Partial<Pick<SafePost, 'id'>>;
  language: string;
}) {
  const ui = useUiTranslation();
  const continuation = getPostContinuation(post);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  if (!continuation) return null;

  const { postId, path, kind } = continuation;
  const count = normalizeCount(
    post.connectedPostCount ?? post.boutContext?.connectedPostCount,
  );
  const label = ui('posts.continueThread');
  const countLabel = ui('posts.connectedPostCount', {
    count: count.toLocaleString(language),
  });
  return (
    <Menu open={open} onOpenChange={setOpen}>
      <MenuTrigger
        ref={trigger}
        appearance="unstyled"
        data-no-post-open
        data-post-thread-trigger
        aria-label={label}
        aria-description={countLabel}
        title={label}
        render={
          <Button
            type="button"
            appearance="ghost"
            tone="neutral"
            size="sm"
            className={`${postActionClassName} data-popup-open:bg-brand-soft data-popup-open:text-brand-text`}
          />
        }
      >
        <ThreadIcon />
        <AnimatedCount
          value={count}
          formatValue={getCountFormatter(language)}
          hideZero
          aria-hidden="true"
        />
      </MenuTrigger>
      <MenuPortal>
        <MenuPositioner side="bottom" align="end" sideOffset={6} className="z-80">
          <MenuPopup
            data-no-post-open
            finalFocus={trigger}
            onKeyDownCapture={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                setOpen(false);
              }
            }}
          >
            <MenuLinkItem render={<Link to={path} />}>
              {kind === 'signal' ? <SignalIcon /> : <QuoteIcon />}
              {ui(kind === 'signal' ? 'editor.writeContribution' : 'posts.quotePost')}
            </MenuLinkItem>
            {postId && (
              <>
                <MenuSeparator />
                <MenuLinkItem render={<Link to={connectedPostsPath(postId)} />}>
                  <ThreadIcon />
                  <span>{ui('posts.viewConnectedPosts')}</span>
                  <span className="ml-auto pl-4 text-xs text-muted-foreground tabular-nums">
                    {count.toLocaleString(language)}
                  </span>
                </MenuLinkItem>
              </>
            )}
          </MenuPopup>
        </MenuPositioner>
      </MenuPortal>
    </Menu>
  );
}
