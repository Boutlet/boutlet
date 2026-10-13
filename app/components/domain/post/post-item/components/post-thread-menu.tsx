import { useRef, useState } from 'react';
import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { SignalIcon, ThreadIcon } from '~/components/icons';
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
import {
  getSignalComposeTarget,
  signalComposePath,
} from '~/lib/posts/compose/signal-compose';

import { postActionClassName } from './post-reaction-button';

/** Only Bout/Mission provide a participation entry point in Season 0. */
export function PostThreadMenu({
  post,
  language,
}: {
  post: Pick<SafePost, 'boutContext'>;
  language: string;
}) {
  const ui = useUiTranslation();
  const target = getSignalComposeTarget(post);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  if (!target) return null;

  const count = normalizeCount(post.boutContext?.connectedPostCount);
  const label = ui('posts.continueThread');
  const countLabel = ui('posts.connectedPostCount', {
    count: count.toLocaleString(language),
  });
  const countRows = [
    { key: 'connected', label: ui('posts.connectedPosts'), count },
    ...(post.boutContext?.role === 'BOUT'
      ? [
          {
            key: 'mission',
            label: ui('posts.boutRoleMission'),
            count: normalizeCount(post.boutContext.connectedMissionCount),
          },
        ]
      : []),
    {
      key: 'signal',
      label: ui('posts.boutRoleSignal'),
      count: normalizeCount(post.boutContext?.connectedSignalCount),
    },
  ];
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
            <MenuLinkItem render={<Link to={signalComposePath(target)} />}>
              <SignalIcon /> {ui('editor.writeContribution')}
            </MenuLinkItem>
            <MenuSeparator />
            <dl
              data-slot="post-thread-count"
              className="space-y-2 px-2.5 py-2 text-xs text-muted-foreground"
            >
              {countRows.map((row) => (
                <div key={row.key} className="flex items-center justify-between gap-5">
                  <dt>{row.label}</dt>
                  <dd className="tabular-nums">{row.count.toLocaleString(language)}</dd>
                </div>
              ))}
            </dl>
          </MenuPopup>
        </MenuPositioner>
      </MenuPortal>
    </Menu>
  );
}
