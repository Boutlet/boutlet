import { memo } from 'react';

import { NOTIFICATION_TEMPLATE_KEYS } from '~/common/notification-template-keys';
import type { SafeNotification } from '~/common/types/data.types';
import { useLanguage } from '~/hooks/use-language';
import { cn } from '~/lib/utils';
import ChannelRequestApprovedTemplate from '~/routes/layouts/components/side-bar/notification/components/templates/channel-request-approved-template';
import { useNotificationStore } from '~/stores/use-notification-store';

import ChannelCreatedTemplate from './templates/channel-created-template';
import ChannelJoinRequestedTemplate from './templates/channel-join-requested-template';
import CommentMentionedTemplate from './templates/comment-mentioned-template';
import CommentRepliedTemplate from './templates/comment-replied-template';
import PostCommentedTemplate from './templates/post-commented-template';
import PostMentionedTemplate from './templates/post-mentioned-template';

interface Props {
  notification: SafeNotification;
  observeRef?: React.Ref<HTMLDivElement>;
}

export default function NotificationItem({ notification, observeRef }: Props) {
  const [language] = useLanguage();
  const isNew = useNotificationStore((s) => s.highlightedIds.has(notification.id));

  return (
    <div
      ref={observeRef}
      className={cn(
        'rounded-lg px-3 py-4.5 @md:px-4 @md:py-5 @lg:px-4.5 @lg:py-5.25 @xl:px-5.25 @xl:py-6 @2xl:px-6.5 @2xl:py-7.5',
        { 'bg-brand/7': isNew },
        { 'hover:bg-accent/90 dark:hover:bg-accent/40': !isNew },
      )}
    >
      <NotificationTemplate notification={notification} language={language} />
    </div>
  );
}

interface NotificationTemplateProps {
  notification: SafeNotification;
  language: string;
}

const NotificationTemplate = memo(function NotificationTemplate({
  notification,
  language,
}: NotificationTemplateProps) {
  switch (notification.templateKey) {
    case NOTIFICATION_TEMPLATE_KEYS.POST_MENTION:
      return <PostMentionedTemplate notification={notification} language={language} />;
    case NOTIFICATION_TEMPLATE_KEYS.POST_COMMENTED:
      return <PostCommentedTemplate notification={notification} language={language} />;
    case NOTIFICATION_TEMPLATE_KEYS.COMMENT_MENTION:
      return <CommentMentionedTemplate notification={notification} language={language} />;
    case NOTIFICATION_TEMPLATE_KEYS.COMMENT_REPLIED:
      return <CommentRepliedTemplate notification={notification} language={language} />;
    case NOTIFICATION_TEMPLATE_KEYS.CHANNEL_CREATED:
      return <ChannelCreatedTemplate notification={notification} language={language} />;
    case NOTIFICATION_TEMPLATE_KEYS.CHANNEL_JOIN_REQUESTED:
      return (
        <ChannelJoinRequestedTemplate notification={notification} language={language} />
      );
    case NOTIFICATION_TEMPLATE_KEYS.CHANNEL_REQUEST_APPROVED:
      return (
        <ChannelRequestApprovedTemplate notification={notification} language={language} />
      );

    default:
      return null;
  }
});
