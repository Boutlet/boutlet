import { useMemo } from 'react';
import { useNavigate } from 'react-router';

import type { SafeNotification } from '~/common/types/data.types';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getPostPath } from '~/lib/utils';
import { NotificationUserAvatar } from '~/routes/layouts/components/side-bar/notification/components/notification-avatars';
import NotificationMentionedText from '~/routes/layouts/components/side-bar/notification/components/notification-mentioned-text';
import NotificationTimeAgo from '~/routes/layouts/components/side-bar/notification/components/notification-time-ago';
import type { CommentMentionTemplateData } from '~/routes/layouts/components/side-bar/notification/components/types/template.types';

interface Props {
  notification: SafeNotification;
  language: string;
}

export default function CommentMentionedTemplate({ notification, language }: Props) {
  const { t } = useRootLoaderData();
  const templateData = notification.templateData as CommentMentionTemplateData;

  const navigate = useNavigate();
  const handleClick = () => {
    navigate(getPostPath(notification.post as any));
  };

  return (
    <div className="flex items-start gap-3 @md:gap-3.5 @lg:gap-4">
      <NotificationUserAvatar user={notification.actorUser} />
      <div className="flex flex-1 justify-between gap-2 @md:gap-3 @lg:gap-4">
        <p className="line-clamp-3 space-x-1 text-[15px]">
          {useMemo(() => {
            switch (language) {
              case 'en':
              case 'ja':
              case 'ko':
              default:
                return (
                  <>
                    <span className="text-foreground/80">
                      <span className="mr-1 font-semibold text-foreground">
                        {templateData.actor.displayName}
                      </span>
                      <span>{t.sideBar.notifications.templates.commentMentioned}</span>
                    </span>
                    <p>
                      {templateData.comment?.content && (
                        <NotificationMentionedText
                          text={templateData.comment.content}
                          onClick={handleClick}
                        />
                      )}
                    </p>
                  </>
                );
            }
            // eslint-disable-next-line react-hooks/exhaustive-deps
          }, [notification, language])}
        </p>
        <NotificationTimeAgo date={notification.createdAt} language={language} />
      </div>
    </div>
  );
}
