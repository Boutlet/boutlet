import type { CommentStatus, NotificationKind, Prisma, UserKind } from '@prisma/client';

export type NotificationAvatarCache = {
  renderCache: Prisma.JsonValue;
};

export type NotificationChannelCreatedPreview = {
  id: string;
  slug: string;
  name: string;
  lang: string;
  i18n: Prisma.JsonValue | null;
  currentAvatar: NotificationAvatarCache | null;
};

export type ChannelCreatedTemplateData = {
  channel: NotificationChannelCreatedPreview;
};

export type ChannelRequestApprovedTemplateData = {
  channel: NotificationChannelCreatedPreview;
};

export type ChannelJoinRequestResolutionStatus = 'pending' | 'approved' | 'rejected';

export type ChannelJoinRequestResolution =
  | { status: 'pending' }
  | {
      status: 'approved' | 'rejected';
      reviewedAt: string;
      reviewedBy: NotificationUserPreview;
      note?: string | null;
    };

export type ChannelJoinRequestedTemplateData = {
  actor: NotificationUserPreview;
  channel: NotificationChannelCreatedPreview;
  member: { id: string; requestedAt?: string };
  resolution: ChannelJoinRequestResolution;
};

export type NotificationFileCache = {
  renderCache: Prisma.JsonValue;
};

export type NotificationUserPreview = {
  id: string;
  kind: UserKind;
  email: string;
  displayName: string;
  handle: string;
  bio: string | null;
  currentAvatar: NotificationAvatarCache | null;
};

export type NotificationChannelPreview = {
  id: string;
  slug: string;
  name: string;
  lang: string;
  currentAvatar: NotificationAvatarCache | null;
};

export type NotificationPostPreview = {
  id: string;
  title: string | null;
  previewText: string | null;
  channelId: string | null;
  channel: NotificationChannelPreview | null;
  thumbnailFile: NotificationFileCache | null;
};

export type NotificationCommentPreview = {
  id: string;
  content: string;
  status: CommentStatus;
  createdAt: string;
  updatedAt: string;
};

export type PostCommentedTemplateData = {
  post: NotificationPostPreview;
  comment: NotificationCommentPreview;
  actor: NotificationUserPreview;
};

export type CommentRepliedTemplateData = PostCommentedTemplateData & {
  parentComment: { id: string };
};

export type CommentMentionTemplateData = PostCommentedTemplateData;

export type PostMentionTemplateData = {
  post: NotificationPostPreview;
  actor: NotificationUserPreview;
};

export type NotificationCommentContext = {
  post: NotificationPostPreview;
  comment: NotificationCommentPreview;
  actor: NotificationUserPreview;
};

export type NotificationPostMentionContext = {
  post: NotificationPostPreview;
  actor: NotificationUserPreview;
};

export type InAppNotificationCreateData = {
  kind: NotificationKind;
  recipientId: string;
  actorUserId: string;
  templateKey: string;
  templateData: Prisma.InputJsonValue;
  dedupeKey: string;
  postId?: string;
  commentId?: string;
  channelId?: string;
  channelEventId?: string;
};
