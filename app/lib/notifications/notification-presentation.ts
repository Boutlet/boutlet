import type { SafeNotification } from '~/common/types/data.types';
import { normalizePostLocale } from '~/common/utils/post-localization';
import { stripSitePathLanguage } from '~/lib/i18n/site-path';
import { uiLanguage } from '~/lib/i18n/translate';

import type { NotificationDictionary } from './notifications.types';

const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const text = (value: unknown) => (typeof value === 'string' ? value : '');

const templateNames = {
  'post.mention': 'postMentioned',
  'post.commented': 'postCommented',
  'comment.mention': 'commentMentioned',
  'comment.replied': 'commentReplied',
  'channel.created': 'channelCreated',
  'channel.join.requested': 'channelJoinRequested',
  'channel.request.approved': 'channelJoinRequestApproved',
} as const;

function neutralLegacyNotificationPath(pathname: string): string {
  const path = stripSitePathLanguage(pathname);
  const post = /^(\/posts\/[^/]+)\/([^/]+)\/?$/i.exec(path);
  if (!post) return path;
  try {
    return normalizePostLocale(decodeURIComponent(post[2])) ? post[1] : path;
  } catch {
    // Invalid encoded suffixes are not language aliases.
    return path;
  }
}

/** Unknown or older notifications still render; template JSON is not trusted markup. */
export function notificationPresentation(
  notification: SafeNotification,
  t: NotificationDictionary,
  language = 'en',
) {
  const data = object(notification.templateData);
  const actor = object(notification.actorUser ?? data.actor);
  const channel = object(notification.channel ?? data.channel);
  const post = object(notification.post ?? data.post);
  const comment = object(notification.comment ?? data.comment);
  const member = object(data.member);
  const resolution = object(data.resolution);
  const channelTemplate = notification.templateKey?.startsWith('channel.');
  const profile = channelTemplate ? channel : actor;
  const cache = object(object(profile.currentAvatar).renderCache);
  const original = object(cache.original);
  const derivatives = object(cache.derivatives);
  const avatar = text(object(derivatives.md).url) || text(original.url);
  const actorName = text(actor.displayName) || t.page.unknownActor;
  const locale = uiLanguage(language);
  const channelName =
    text(object(object(channel.i18n).name)[locale]) ||
    text(channel.name) ||
    t.page.unknownChannel;
  const postPreview =
    text(object(object(post.i18n).previewText)[locale]) || text(post.previewText);
  const name = channelTemplate ? channelName : actorName;
  const template = Object.hasOwn(templateNames, notification.templateKey ?? '')
    ? templateNames[notification.templateKey as keyof typeof templateNames]
    : undefined;
  const sentence = template
    ? t.templates[template]
    : notification.title || t.page.fallback;
  let href: string | undefined;
  if (channelTemplate && text(channel.slug))
    href = `/channels/${encodeURIComponent(text(channel.slug))}`;
  else if (text(post.id)) href = `/posts/${encodeURIComponent(text(post.id))}`;
  else if (notification.url?.startsWith('/') && !notification.url.startsWith('//')) {
    try {
      const target = new URL(notification.url, 'https://notification.local');
      if (target.origin === 'https://notification.local')
        href =
          neutralLegacyNotificationPath(target.pathname) + target.search + target.hash;
    } catch {
      /* Malformed notification URLs render as plain text. */
    }
  }
  const preview =
    template && !channelTemplate
      ? notification.templateKey === 'post.mention'
        ? postPreview
        : comment.status === 'DELETED'
          ? t.page.deletedComment
          : text(comment.content)
      : notification.preview || notification.content || '';
  return {
    sentence,
    actorName,
    channelName,
    name,
    avatar,
    blurhash: text(original.blurhash),
    href,
    preview,
    request:
      notification.templateKey === 'channel.join.requested' &&
      text(channel.id) &&
      text(member.id)
        ? {
            channelId: text(channel.id),
            memberId: text(member.id),
            status:
              resolution.status === 'approved' || resolution.status === 'rejected'
                ? resolution.status
                : ('pending' as const),
          }
        : null,
  };
}
