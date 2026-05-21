import { useMemo } from 'react';

import type { SafeNotification } from '~/common/types/data.types';
import useQueries from '~/hooks/use-queries';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

import { NotificationUserAvatar } from '../notification-avatars';
import NotificationMentionedText from '../notification-mentioned-text';
import NotificationTimeAgo from '../notification-time-ago';
import type { CommentMentionTemplateData } from '../types/template.types';

interface Props {
  notification: SafeNotification;
  language: string;
}

export default function CommentMentionedTemplate({ notification, language }: Props) {
  const { t } = useRootLoaderData();
  const templateData = notification.templateData as CommentMentionTemplateData;
  const comment = notification.comment;

  const [queries, setQueries] = useQueries<{ post?: string }>();
  const { handleTabChange } = useSideBarStore();
  const handleClick = () => {
    if (queries.post === templateData.post.id) {
      handleTabChange(SideBarTab.FEED, true);
      return;
    }
    setQueries((params) => {
      params.set('post', templateData.post.id);
      return params;
    });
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
                      {comment?.content && (
                        <NotificationMentionedText
                          text={comment.content}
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
