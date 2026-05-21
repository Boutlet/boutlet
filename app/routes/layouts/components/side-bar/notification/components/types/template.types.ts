import type { NotificationKind, Prisma } from '@prisma/client';

export type ChannelCreatedTemplateData = {
  channel: {
    id: string;
    name: string;
    slug: string;
  };
};

export type CommentNotificationActor = {
  id: string;
  displayName: string;
  handle: string;
};

export type CommentNotificationPost = {
  id: string;
  title: string | null;
  channelId: string | null;
};

export type PostCommentedTemplateData = {
  post: CommentNotificationPost;
  comment: { id: string };
  actor: CommentNotificationActor;
};

export type CommentRepliedTemplateData = PostCommentedTemplateData & {
  parentComment: { id: string };
};

export type CommentMentionTemplateData = PostCommentedTemplateData;

export type PostMentionTemplateData = {
  post: CommentNotificationPost;
  actor: CommentNotificationActor;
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
