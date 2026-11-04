import { type Ref, useState } from 'react';
import { Link } from 'react-router';
import { cn } from 'tailwind-variants';

import type { SafeNotification } from '~/common/types/data.types';
import { parseCommentMentions } from '~/components/domain/post/comments/comment-utils';
import { ActivityIcon, BoutIcon, RewardGuideIcon } from '~/components/icons';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import { toast } from '~/components/ui/primitives/toast';
import {
  channelMemberJoinRequestApprove,
  channelMemberJoinRequestReject,
} from '~/lib/api/channels/channel-members.api';
import { getTimeAgo } from '~/lib/date';
import { useClientDateTime } from '~/lib/date-time/client-date-time';
import { notificationPresentation } from '~/lib/notifications/notification-presentation';
import type { NotificationDictionary } from '~/lib/notifications/notifications.types';

export function NotificationItem({
  notification,
  t,
  language,
  highlighted,
  highlightPosition = 'single',
  observeRef,
  isCurrent,
  onResolved,
}: {
  notification: SafeNotification;
  t: NotificationDictionary;
  language: string;
  highlighted: boolean;
  highlightPosition?: 'single' | 'start' | 'middle' | 'end';
  observeRef: Ref<HTMLLIElement>;
  isCurrent: () => boolean;
  onResolved: () => void;
}) {
  const view = notificationPresentation(notification, t, language);
  const dates = useClientDateTime(language);
  const SystemIcon =
    view.domain?.icon === 'reward'
      ? RewardGuideIcon
      : view.domain?.icon === 'result'
        ? ActivityIcon
        : BoutIcon;
  const [busy, setBusy] = useState<'approved' | 'rejected' | null>(null);
  const [resolved, setResolved] = useState<'approved' | 'rejected' | null>(null);
  const status = view.request?.status !== 'pending' ? view.request?.status : resolved;
  async function resolveRequest(action: 'approved' | 'rejected') {
    if (!view.request || busy || status || !isCurrent()) return;
    setBusy(action);
    try {
      const response = await (
        action === 'approved'
          ? channelMemberJoinRequestApprove
          : channelMemberJoinRequestReject
      )(view.request.channelId, view.request.memberId);
      if (!isCurrent()) return;
      if (response.ok === false) throw new Error('Join request failed');
      setResolved(action);
      toast.add({
        title: action === 'approved' ? t.actions.approveSuccess : t.actions.rejectSuccess,
        tone: 'success',
      });
      onResolved();
    } catch {
      if (isCurrent()) toast.add({ title: t.actions.error, tone: 'danger' });
    } finally {
      if (isCurrent()) setBusy(null);
    }
  }
  const content = (
    <>
      {view.domain ? (
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-text"
          aria-hidden="true"
        >
          <SystemIcon className="size-5" />
        </span>
      ) : (
        <Avatar
          size="md"
          className={
            view.request || notification.templateKey?.startsWith('channel.')
              ? 'rounded-xl'
              : undefined
          }
          src={view.avatar || undefined}
          alt=""
          aria-hidden="true"
          fallback={
            view.blurhash ? (
              <AvatarBlurhash hash={view.blurhash} />
            ) : (
              view.name.slice(0, 1)
            )
          }
        />
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-sm leading-6 wrap-anywhere text-foreground t:text-base">
          {view.sentence.split(/(\{\{actor\}\}|\{\{channel\}\})/).map((part, index) =>
            part === '{{actor}}' || part === '{{channel}}' ? (
              <span key={index} className="font-semibold">
                {part === '{{actor}}' ? view.actorName : view.channelName}
              </span>
            ) : (
              part
            ),
          )}
        </p>
        {view.preview && (
          <p className="line-clamp-2 text-sm leading-6 wrap-anywhere whitespace-pre-wrap text-muted-foreground">
            {parseCommentMentions(view.preview).map((part, index) =>
              part.handle ? (
                <span key={index} className="font-medium text-brand-text">
                  {part.text}
                </span>
              ) : (
                part.text
              ),
            )}
          </p>
        )}
        {view.domain &&
          (view.domain.verdict || view.domain.amount || view.domain.deadlineAt) && (
            <div className="space-y-1 text-xs leading-5 text-muted-foreground">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {view.domain.verdict && (
                  <span>
                    {t.domain.provisional} · {view.domain.verdict}
                  </span>
                )}
                {view.domain.amount && (
                  <span>
                    {view.domain.amountLabel}{' '}
                    <strong className="ml-1 font-semibold text-brand-text">
                      {view.domain.amount}
                    </strong>
                  </span>
                )}
              </div>
              {view.domain.deadlineAt && (
                <p>
                  {t.domain.appealDeadline} ·{' '}
                  <time dateTime={view.domain.deadlineAt}>
                    {dates.format(view.domain.deadlineAt)}
                  </time>
                </p>
              )}
            </div>
          )}
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {view.grouped && (
            <>
              <span>
                {t.page.bundleTotal.replace('{{count}}', String(view.bundleCount))}
              </span>
              {view.newCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.page.bundleNew.replace('{{count}}', String(view.newCount))}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
            </>
          )}
          <time
            dateTime={view.activityAt}
            title={new Date(view.activityAt).toLocaleString(language)}
          >
            {getTimeAgo(view.activityAt, language.split('-')[0])}
          </time>
        </div>
      </div>
      <span
        aria-hidden="true"
        className={cn(
          'mt-2 size-1.5 shrink-0 rounded-full bg-brand',
          !highlighted && 'invisible',
        )}
      />
      <span className="sr-only">
        {notification.status === 'UNREAD' ? t.page.unread : t.page.read}
      </span>
    </>
  );
  const contentClassName =
    'flex items-start gap-3 px-4 py-4 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus t:gap-4 t:px-6 d:px-5';
  return (
    <li
      ref={observeRef}
      data-notification-id={notification.id}
      data-notification-version={notification.bundleVersion ?? 1}
      data-unread={notification.status === 'UNREAD' || undefined}
      className={cn(
        'overflow-hidden',
        highlighted && {
          'd:rounded-xl': highlightPosition === 'single',
          'd:rounded-t-xl': highlightPosition === 'start',
          'd:rounded-b-xl': highlightPosition === 'end',
        },
        highlighted
          ? 'bg-brand-soft/60 dark:bg-brand-soft/40'
          : 'hover:bg-muted/40 d:rounded-xl',
      )}
    >
      {view.href ? (
        <Link to={view.href} className={contentClassName}>
          {content}
        </Link>
      ) : (
        <div className={contentClassName}>{content}</div>
      )}
      {view.request && (
        <div className="flex flex-wrap items-center justify-end gap-2 px-4 pb-4 t:px-6 d:px-5">
          {status ? (
            <span className="text-sm text-muted-foreground">
              {status === 'approved' ? t.actions.approved : t.actions.rejected}
            </span>
          ) : (
            <>
              <Button
                size="sm"
                className="h-11 d:h-8"
                tone="neutral"
                appearance="outline"
                disabled={!!busy}
                loading={busy === 'rejected'}
                onClick={() => void resolveRequest('rejected')}
              >
                {t.actions.reject}
              </Button>
              <Button
                size="sm"
                className="h-11 d:h-8"
                disabled={!!busy}
                loading={busy === 'approved'}
                onClick={() => void resolveRequest('approved')}
              >
                {t.actions.approve}
              </Button>
            </>
          )}
        </div>
      )}
    </li>
  );
}
