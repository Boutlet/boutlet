import { useCallback } from 'react';

import { StreamTopic } from '~/common/stream-topics';
import type { SseHubData } from '~/common/types';
import type { PostReactionOnlyKind, SafeComment } from '~/common/types/data.types';
import type { StreamQueuePayloadData } from '~/common/types/stream-payload.types';
import { useSSE } from '~/hooks/use-sse';
import { findPost } from '~/lib/api/posts/post.api';
import { commentsList } from '~/routes/layouts/components/side-bar/feed/components/feed-posts/components/post-comments/apis/comments-api';
import { useCommentsStore } from '~/routes/layouts/components/side-bar/feed/components/feed-posts/components/post-comments/stores/use-comments-store';
import { useFeedStore } from '~/stores/use-feed-store';
import { useStreamStore } from '~/stores/use-stream-store';

const TOPIC_PAYLOAD_KIND: Record<StreamTopic, StreamQueuePayloadData['kind']> = {
  [StreamTopic.POSTS_CREATED]: 'post',
  [StreamTopic.POSTS_UPDATED]: 'post',
  [StreamTopic.COMMENTS_ADDED]: 'comment',
  [StreamTopic.COMMENTS_REMOVED]: 'comment',
  [StreamTopic.COMMENTS_UPDATED]: 'comment',
  [StreamTopic.REACTIONS_ADDED]: 'reaction',
  [StreamTopic.REACTIONS_REMOVED]: 'reaction',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isStreamHubMessage(value: unknown): value is SseHubData<StreamQueuePayloadData> {
  if (!isRecord(value)) return false;
  if (typeof value.topic !== 'string') return false;
  if (!isRecord(value.data)) return false;
  if (typeof value.data.kind !== 'string') return false;
  return true;
}

function summaryToReactions(
  byKind: Record<string, number | undefined>,
): PostReactionOnlyKind[] {
  return Object.entries(byKind).flatMap(([kind, count]) => {
    const safeCount = Math.max(0, Number(count) || 0);
    return Array.from({ length: safeCount }, (_, index) => ({
      userId: `stream:${kind}:${index}`,
      kind: kind as PostReactionOnlyKind['kind'],
    }));
  });
}

export default function useStream() {
  const store = useStreamStore();

  const sseCallback = useCallback(({ data: hub }: { data: unknown }) => {
    if (!isStreamHubMessage(hub)) return;
    const topic = hub.topic as StreamTopic;
    if (!Object.values(StreamTopic).includes(topic)) return;

    const payload = hub.data;
    const expectedKind = TOPIC_PAYLOAD_KIND[topic];
    if (payload.kind !== expectedKind) return;

    void (async () => {
      switch (topic) {
        case StreamTopic.POSTS_CREATED: {
          if (payload.kind !== 'post') break;
          for (const op of payload.ops) {
            if (op.op !== 'prepend') continue;
            if (useFeedStore.getState().findPostById(op.postId)) continue;
            const res = await findPost(op.postId);
            if (res.ok === false || !res.data.post) continue;
            const next = useFeedStore.getState();
            next.prependPostEverywhere(res.data.post);
            if (res.data.filesById && Object.keys(res.data.filesById).length > 0) {
              next.addFilesById(res.data.filesById);
            }
            if (
              res.data.codeHtmlsById &&
              Object.keys(res.data.codeHtmlsById).length > 0
            ) {
              next.addCodeHtmlsByPostId({ [op.postId]: res.data.codeHtmlsById });
            }
            if (
              res.data.paywallsByKey &&
              Object.keys(res.data.paywallsByKey).length > 0
            ) {
              next.addPaywallsByPostId({ [op.postId]: res.data.paywallsByKey });
            }
            if (
              op.lockedPaywallsByPostId &&
              Object.keys(op.lockedPaywallsByPostId).length > 0
            ) {
              next.addLockedPaywallsByPostId(op.lockedPaywallsByPostId);
            }
          }
          break;
        }
        case StreamTopic.POSTS_UPDATED: {
          if (payload.kind !== 'post') break;
          for (const op of payload.ops) {
            if (op.op === 'remove') {
              useFeedStore.getState().removePostEverywhere(op.postId);
              continue;
            }
            useFeedStore.getState().applyPostPatch(op.postId, op.post);
            if (
              op.lockedPaywallsByPostId &&
              Object.keys(op.lockedPaywallsByPostId).length > 0
            ) {
              useFeedStore
                .getState()
                .addLockedPaywallsByPostId(op.lockedPaywallsByPostId);
            }
          }
          break;
        }
        case StreamTopic.COMMENTS_ADDED: {
          if (payload.kind !== 'comment') break;
          for (const op of payload.ops) {
            if (op.op !== 'push') continue;
            useFeedStore.getState().incrementPostCommentCount(op.postId, 1);
            const cs = useCommentsStore.getState();
            if (cs.postId !== op.postId) continue;
            const listRes = await commentsList({
              postId: op.postId,
              orderBy: 'desc',
              limit: 1,
            });
            if (listRes.ok === false || !listRes.data.items?.length) continue;
            const item = listRes.data.items[0];
            if (item.id !== op.commentId) continue;
            useCommentsStore.getState().appendComment(op.postId, item);
          }
          break;
        }
        case StreamTopic.COMMENTS_REMOVED: {
          if (payload.kind !== 'comment') break;
          for (const op of payload.ops) {
            if (op.op !== 'remove') continue;
            useFeedStore.getState().incrementPostCommentCount(op.postId, -1);
            useCommentsStore.getState().removeCommentById(op.postId, op.commentId);
          }
          break;
        }
        case StreamTopic.COMMENTS_UPDATED: {
          if (payload.kind !== 'comment') break;
          for (const op of payload.ops) {
            if (op.op !== 'upsert') continue;
            const { comment } = op;
            useCommentsStore.getState().patchComment(op.postId, op.commentId, {
              content: comment.content,
              replyCount: comment.replyCount,
              reactionCount: comment.reactionCount,
              likeCount: comment.likeCount,
              updatedAt: comment.updatedAt,
              status: comment.status as SafeComment['status'],
            });
          }
          break;
        }
        case StreamTopic.REACTIONS_ADDED:
        case StreamTopic.REACTIONS_REMOVED: {
          if (payload.kind !== 'reaction') break;
          const { bucket } = payload;
          for (const op of payload.ops) {
            if (op.op !== 'sync') continue;
            if (op.targetType === 'post') {
              useFeedStore.getState().applyReactionSummaryToPost(op.targetId, op.summary);
            } else if (op.targetType === 'comment') {
              const postId = bucket.postId;
              if (!postId) continue;
              useCommentsStore.getState().patchComment(postId, op.targetId, {
                reactionCount: op.summary.reactionCount,
                likeCount: op.summary.likeCount,
                reactions: summaryToReactions(
                  op.summary.byKind,
                ) as SafeComment['reactions'],
              });
            }
          }
          break;
        }
        default:
          break;
      }
    })();
  }, []);

  useSSE<SseHubData<StreamQueuePayloadData>>('/stream/sub', sseCallback);

  return {
    store,
  };
}
