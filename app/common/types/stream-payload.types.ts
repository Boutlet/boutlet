import type { ReactionKind } from '@prisma/client';

import type { StreamTopic } from '~/common/stream-topics';
import type { LockedPaywall } from '~/lib/api/posts/types/post.types';
import type {
  NotificationChannelCreatedPreview,
  NotificationCommentPreview,
  NotificationPostPreview,
  NotificationUserPreview,
} from '~/routes/layouts/components/side-bar/notification/components/types/template.types';

export type StreamWindow = {
  startedAt: number;
  endedAt: number;
};

export type StreamPostSnapshot = {
  id: string;
  channelId: string | null;
  authorId: string | null;
  title: string | null;
  previewText: string | null;
  status: string;
  visibility: string;
  publishedAt: string | null;
  updatedAt: string;
  commentCount: number;
  reactionCount: number;
  likeCount: number;
};

export type StreamCommentSnapshot = {
  id: string;
  postId: string;
  parentCommentId: string | null;
  rootCommentId: string | null;
  authorId: string | null;
  status: string;
  content: string;
  replyCount: number;
  reactionCount: number;
  likeCount: number;
  createdAt: string;
  updatedAt: string;
};

export type StreamPostOp =
  | {
      op: 'prepend' | 'upsert';
      postId: string;
      post: StreamPostSnapshot;
      lockedPaywallsByPostId: Record<string, Record<string, LockedPaywall>>;
    }
  | {
      op: 'remove';
      postId: string;
    };

export type StreamCommentOp =
  | {
      op: 'push' | 'upsert';
      postId: string;
      commentId: string;
      comment: StreamCommentSnapshot;
    }
  | {
      op: 'remove';
      postId: string;
      commentId: string;
    };

export type StreamReactionSummary = {
  reactionCount: number;
  likeCount: number;
  byKind: Partial<Record<ReactionKind, number>>;
};

export type StreamReactionOp = {
  op: 'sync';
  targetType: 'post' | 'comment';
  targetId: string;
  actorIds: string[];
  summary: StreamReactionSummary;
};

export type StreamNotificationSnapshot = {
  id: string;
  recipientId: string;
  actorUserId: string | null;
  kind: string;
  status: string;
  templateKey: string | null;
  templateData: unknown;
  postId: string | null;
  commentId: string | null;
  channelId: string | null;
  createdAt: string;
  readAt: string | null;
  bundleKey: string | null;
  bundleCount: number;
  bundleVersion: number;
  readVersion: number;
  lastBundledAt: string | null;
  lastActivityAt: string;
  bundleWindowEndsAt: string | null;
  actorUser: NotificationUserPreview | null;
  post: NotificationPostPreview | null;
  comment: NotificationCommentPreview | null;
  channel: NotificationChannelCreatedPreview | null;
};

export type StreamNotificationOp = {
  op: 'push' | 'upsert';
  notificationId: string;
  notification: StreamNotificationSnapshot;
};

export type StreamQueuePayload = {
  topic: StreamTopic;
  data:
    | {
        kind: 'post';
        bucket: { channelId?: string; postId?: string };
        ops: StreamPostOp[];
      }
    | { kind: 'comment'; bucket: { postId: string }; ops: StreamCommentOp[] }
    | {
        kind: 'reaction';
        bucket: { postId?: string; commentId?: string };
        ops: StreamReactionOp[];
      }
    | {
        kind: 'notification';
        bucket: { recipientId: string };
        unreadCount?: number;
        snapshotAsOf?: string;
        ops: StreamNotificationOp[];
      };
  window?: StreamWindow;
};
