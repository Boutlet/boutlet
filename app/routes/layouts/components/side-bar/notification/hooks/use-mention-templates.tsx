/* eslint-disable jsx-a11y/click-events-have-key-events */

import { CircleAlert, CircleCheck, Info, Loader, TriangleAlert } from 'lucide-react';
import { useMemo } from 'react';
import { flushSync } from 'react-dom';
import { CgProfile } from 'react-icons/cg';

import type { ClientUser } from '~/common/types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import type { ClientNotification } from '~/hooks/use-alerts/types/alerts';
import { useLanguage } from '~/hooks/use-language';
import useQueries from '~/hooks/use-queries';
import { getTimeAgo } from '~/lib/date';
import { cn } from '~/lib/utils';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

enum ToastLevel {
  LOADING = 'loading',
  SUCCESS = 'success',
  ERROR = 'error',
  INFO = 'info',
  WARNING = 'warning',
}

const TOAST_ICONS: {
  [key in ToastLevel]: React.ReactNode;
} = {
  [ToastLevel.LOADING]: <Loader className="animate-spin" />,
  [ToastLevel.SUCCESS]: <CircleCheck />,
  [ToastLevel.ERROR]: <CircleAlert />,
  [ToastLevel.INFO]: <Info />,
  [ToastLevel.WARNING]: <TriangleAlert />,
};

export enum NotificationType {
  SOCIAL_MENTION = 'socialMention',
  COMMENT_MENTION = 'commentMention',
  SOCIAL_COMMENT = 'socialComment',
  COMMENT_REPLY = 'commentReply',
  SOCIAL_REACTION = 'socialReaction',
  COMMENT_REACTION = 'commentReaction',
  SOCIAL_SHARE = 'socialShare',
  SOCIAL_QUOTE = 'socialQuote',
  SYSTEM = 'system',
}

const NOTIFICATION_LEVELS: { [key in NotificationType]?: ToastLevel } = {
  socialMention: ToastLevel.INFO,
  commentMention: ToastLevel.INFO,
};

export interface MentionTemplate {
  actor?: ClientUser;
  title?: React.ReactNode | string;
  description?: React.ReactNode | string;
}

export default function useMentionTemplates({
  notification,
}: {
  notification: ClientNotification;
}) {
  const type = notification.type as NotificationType;
  const level = NOTIFICATION_LEVELS[type] || ToastLevel.INFO;
  const icon = level && TOAST_ICONS[level] ? TOAST_ICONS[level] : null;
  const [language] = useLanguage();
  const [, setQueries] = useQueries<{ feed?: string }>();

  const sideBarStore = useSideBarStore();
  const handleClick = () => {
    if (notification.social) {
      flushSync(() => {
        const params = new URLSearchParams(window.location.search);
        if (params.get('feed') === notification.social.docId) {
          sideBarStore.handleTabChange(SideBarTab.FEED);
        }
        setQueries(() => {
          params.set('feed', notification.social.docId);
          return params;
        });
      });
    }
  };

  const template = useMemo(() => {
    if (!notification.actor) return null;
    const ActorAvatar = (
      <Avatar
        src={notification.actor.currentAvatar?.largeUrl}
        fallback={
          notification.actor.currentAvatar?.blurhash ? (
            <AvatarBlurhash hash={notification.actor.currentAvatar.blurhash} />
          ) : (
            <CgProfile className="text-muted-foreground/90" />
          )
        }
        className="size-8"
      />
    );
    const data = {
      actor: notification.actor,
      title: null,
      description: '',
    };
    switch (language) {
      case 'ko':
        data.description = `님이 ${type === NotificationType.COMMENT_MENTION ? '댓글에서 ' : ''} 당신을 언급했습니다.`;
        break;
      case 'ja':
        data.description = `さんが${type === NotificationType.COMMENT_MENTION ? 'コメントで' : ''}あなたに言及しました。`;
        break;
      case 'en':
      default:
        data.description = ` mentioned you${type === NotificationType.COMMENT_MENTION ? ' in a comment' : ''}.`;
        break;
    }

    return {
      level,
      icon,
      template: (
        <div
          role="button"
          tabIndex={0}
          className={cn(
            '@container flex w-full cursor-pointer items-center justify-between gap-1.5 rounded-lg bg-popover bg-clip-padding p-4 shadow-sm',
            level === ToastLevel.SUCCESS && 'bg-success/20 text-success-foreground',
            level === ToastLevel.ERROR && 'bg-danger/20 text-danger-foreground',
            level === ToastLevel.INFO && 'bg-info/20 text-info-foreground',
            level === ToastLevel.WARNING && 'bg-warning/20 text-warning-foreground',
          )}
          onClick={handleClick}
        >
          <div className="flex w-full items-start gap-3">
            <div
              className="flex h-8 shrink-0 items-center [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5"
              data-slot="toast-icon"
            >
              {icon}
            </div>
            <div className="inline-flex grow flex-wrap items-center gap-1">
              <div className="inline-flex items-center gap-1.5">
                {ActorAvatar}
                <span>{notification.actor.name}</span>
              </div>
              <span className="text-muted-foreground/90">{data.description}</span>
            </div>
            <div className="flex h-8 shrink-0 items-center">
              <span className="ml-2 text-xs text-muted-foreground">
                {getTimeAgo(new Date(notification.createdAt), language)}
              </span>
            </div>
          </div>
        </div>
      ),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, level, icon, notification, language]);

  return template;
}
