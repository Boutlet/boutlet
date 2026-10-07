import { type Ref, useState } from 'react';
import { Link } from 'react-router';
import { cn } from 'tailwind-variants';

import type { SafeNotification } from '~/common/types/data.types';
import { parseCommentMentions } from '~/components/domain/post/comments/comment-utils';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import { toast } from '~/components/ui/primitives/toast';
import {
  channelMemberJoinRequestApprove,
  channelMemberJoinRequestReject,
} from '~/lib/api/channels/channel-members.api';
import { getTimeAgo } from '~/lib/date';
import { notificationPresentation } from '~/lib/notifications/notification-presentation';
import type { NotificationDictionary } from '~/lib/notifications/notifications.types';

export function NotificationItem({
  notification,
  t,
  language,
  highlighted,
  observeRef,
  isCurrent,
  onResolved,
}: {
  notification: SafeNotification;
  t: NotificationDictionary;
  language: string;
  highlighted: boolean;
  observeRef: Ref<HTMLLIElement>;
  isCurrent: () => boolean;
  onResolved: () => void;
}) {
  const view = notificationPresentation(notification, t, language);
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
          view.blurhash ? <AvatarBlurhash hash={view.blurhash} /> : view.name.slice(0, 1)
        }
      />
      <div className="min-w-0 flex-1 space-y-2">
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
          <p className="line-clamp-3 text-sm leading-6 wrap-anywhere whitespace-pre-wrap text-muted-foreground">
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
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {view.grouped && (
            <>
              <span className="rounded-full bg-muted px-2 py-0.5">
                {t.page.bundleTotal.replace('{{count}}', String(view.bundleCount))}
              </span>
              {view.newCount > 0 && (
                <span className="rounded-full bg-brand-soft px-2 py-0.5 font-medium text-brand-text">
                  {t.page.bundleNew.replace('{{count}}', String(view.newCount))}
                </span>
              )}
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
      {highlighted && (
        <span
          aria-hidden="true"
          className="mt-2 size-1.5 shrink-0 rounded-full bg-brand"
        />
      )}
      <span className="sr-only">
        {notification.status === 'UNREAD' ? t.page.unread : t.page.read}
      </span>
    </>
  );
  const contentClassName =
    'flex items-start gap-3 py-4 outline-none focus-visible:ring-2 focus-visible:ring-focus t:gap-4 t:px-5 t:py-6';
  return (
    <li
      ref={observeRef}
      data-notification-id={notification.id}
      data-notification-version={notification.bundleVersion ?? 1}
      data-unread={notification.status === 'UNREAD' || undefined}
      className={cn(
        'overflow-hidden',
        highlighted
          ? 'bg-brand-soft/60 dark:bg-brand-soft/40'
          : 'rounded-md hover:bg-muted/40',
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
        <div className="flex flex-wrap items-center justify-end gap-2 px-4 pb-4 t:px-5">
          {status ? (
            <span className="text-sm text-muted-foreground">
              {status === 'approved' ? t.actions.approved : t.actions.rejected}
            </span>
          ) : (
            <>
              <Button
                size="sm"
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
