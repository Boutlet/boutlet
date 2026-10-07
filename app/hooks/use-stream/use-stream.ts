// import { useCallback } from 'react';

// import { CRYPTO_NEWS_SLUG } from '~/common/channel';
// import { StreamTopic } from '~/common/stream-topics';
// import type { SseHubData } from '~/common/types';
// import type {
//   PostReactionOnlyKind,
//   SafeComment,
//   SafePost,
//   SafeReplyComment,
// } from '~/common/types/data.types';
// import type { StreamQueuePayload } from '~/common/types/stream-payload.types';
// import { useSSE } from '~/hooks/use-sse';
// import { findPost } from '~/lib/api/posts/post.api';
// import { captureScrollSnapshots } from '~/lib/feed-scroll';
// import { safeFetch } from '~/lib/fetch';
// import { notificationActivityAt } from '~/lib/notifications/notifications-cache';

// type StreamQueuePayloadData = StreamQueuePayload['data'];

// const TOPIC_PAYLOAD_KIND: Record<StreamTopic, StreamQueuePayloadData['kind']> = {
//   [StreamTopic.POSTS_CREATED]: 'post',
//   [StreamTopic.POSTS_UPDATED]: 'post',
//   [StreamTopic.COMMENTS_ADDED]: 'comment',
//   [StreamTopic.COMMENTS_REMOVED]: 'comment',
//   [StreamTopic.COMMENTS_UPDATED]: 'comment',
//   [StreamTopic.REACTIONS_ADDED]: 'reaction',
//   [StreamTopic.REACTIONS_REMOVED]: 'reaction',
//   [StreamTopic.NOTIFICATIONS]: 'notification',
// };

// function isRecord(value: unknown): value is Record<string, unknown> {
//   return typeof value === 'object' && value !== null;
// }

// function isStreamHubMessage(value: unknown): value is SseHubData<StreamQueuePayloadData> {
//   if (!isRecord(value)) return false;
//   if (typeof value.topic !== 'string') return false;
//   if (!isRecord(value.data)) return false;
//   if (typeof value.data.kind !== 'string') return false;
//   return true;
// }

// function shouldPreserveSidebarPrepend(
//   post: SafePost,
//   feedTab: string,
//   channelFeeds: Record<string, ChannelFeedState>,
// ): boolean {
//   if (feedTab === CRYPTO_NEWS_SLUG) return false;
//   if (!feedTab || feedTab === FEED) return true;
//   const slug = post.channel?.slug;
//   return slug === feedTab && Boolean(channelFeeds[feedTab]);
// }

// function shouldPreserveMainPrepend(
//   post: SafePost,
//   mainListFeedKey: string | null,
//   _channelFeeds: Record<string, ChannelFeedState>,
// ): boolean {
//   if (!mainListFeedKey) return false;
//   if (mainListFeedKey === FEED) return true;
//   return post.channel?.slug === mainListFeedKey;
// }

// function shouldPrependToMainFeed(post: SafePost): boolean {
//   const channelSlug = post.channel?.slug;
//   if (
//     channelSlug &&
//     FEED_MAIN_ONLY_ARTICLE_CHANNEL_SLUGS.includes(channelSlug) &&
//     post.type !== 'ARTICLE'
//   ) {
//     return false;
//   }
//   return true;
// }

// function summaryToReactions(
//   byKind: Record<string, number | undefined>,
// ): PostReactionOnlyKind[] {
//   return Object.entries(byKind).flatMap(([kind, count]) => {
//     const safeCount = Math.max(0, Number(count) || 0);
//     return Array.from({ length: safeCount }, (_, index) => ({
//       userId: `stream:${kind}:${index}`,
//       kind: kind as PostReactionOnlyKind['kind'],
//     }));
//   });
// }

// export default function useStream() {
//   const store = useStreamStore();

//   const sseCallback = useCallback(({ data: hub }: { data: unknown }) => {
//     if (!isStreamHubMessage(hub)) return;
//     const topic = hub.topic as StreamTopic;
//     if (!Object.values(StreamTopic).includes(topic)) return;

//     const payload = hub.data;
//     const expectedKind = TOPIC_PAYLOAD_KIND[topic];
//     if (payload.kind !== expectedKind) return;

//     void (async () => {
//       switch (topic) {
//         // * 포스트, 코멘트
//         case StreamTopic.POSTS_CREATED: {
//           if (payload.kind !== 'post') break;
//           for (const op of payload.ops) {
//             if (op.op !== 'prepend') continue;
//             if (useFeedStore.getState().findPostById(op.postId)) continue;
//             const res = await findPost(op.postId);
//             if (res.ok === false || !res.data.post) continue;
//             const next = useFeedStore.getState();
//             const created = res.data.post;
//             const sidebarPreserve = shouldPreserveSidebarPrepend(
//               created,
//               next.feedTab,
//               next.channelFeeds,
//             );
//             const mainPreserve = shouldPreserveMainPrepend(
//               created,
//               next.mainListFeedKey,
//               next.channelFeeds,
//             );
//             const mainFeedPrepend = mainPreserve && shouldPrependToMainFeed(created);
//             const prependToMainFeed = shouldPrependToMainFeed(created);
//             const sidebarFeedPrepend =
//               sidebarPreserve &&
//               (!next.feedTab || next.feedTab === FEED) &&
//               prependToMainFeed;
//             const channelSlug = created.channel?.slug;
//             const sidebarChannelPrepend =
//               sidebarPreserve && Boolean(channelSlug) && next.feedTab === channelSlug;

//             if (sidebarFeedPrepend || sidebarChannelPrepend || mainFeedPrepend) {
//               const snapshotTargets: Array<'root' | 'scrollRef'> = [];
//               if (sidebarFeedPrepend || sidebarChannelPrepend) {
//                 snapshotTargets.push('scrollRef');
//               }
//               if (mainFeedPrepend) snapshotTargets.push('root');

//               const anchorPostId = mainFeedPrepend
//                 ? next.mainListFeedKey === FEED
//                   ? next.posts?.[0]?.id
//                   : next.mainListFeedKey
//                     ? next.channelFeeds[next.mainListFeedKey]?.posts?.[0]?.id
//                     : undefined
//                 : undefined;

//               const snapshots = captureScrollSnapshots(snapshotTargets, {
//                 anchorPostId,
//               });
//               if (snapshots.length > 0) {
//                 next.setPendingAdjust({
//                   shouldAdjust: true,
//                   snapshots,
//                 });
//               }

//               const mainFeedPreserve = mainFeedPrepend && next.mainListFeedKey === FEED;
//               const mainChannelPreserve =
//                 mainPreserve &&
//                 Boolean(channelSlug) &&
//                 next.mainListFeedKey === channelSlug;

//               if (
//                 (sidebarFeedPrepend || mainFeedPreserve) &&
//                 FEED_MAIN_BANNED_CHANNEL_SLUGS.indexOf(created.channel?.slug ?? '') === -1
//               ) {
//                 next.addNewPostsCount(1);
//               }
//               if (sidebarChannelPrepend || mainChannelPreserve) {
//                 next.addChannelNewPostsCount(channelSlug!, 1);
//               }
//             }
//             if (prependToMainFeed) {
//               next.prependPostEverywhere(created);
//             } else if (channelSlug) {
//               next.prependChannelPosts(channelSlug, [created]);
//             }
//             if (res.data.filesById && Object.keys(res.data.filesById).length > 0) {
//               next.addFilesById(res.data.filesById);
//             }
//             if (
//               res.data.codeHtmlsById &&
//               Object.keys(res.data.codeHtmlsById).length > 0
//             ) {
//               next.addCodeHtmlsByPostId({
//                 [op.postId]: res.data.codeHtmlsById,
//               });
//             }
//             if (
//               res.data.paywallsByKey &&
//               Object.keys(res.data.paywallsByKey).length > 0
//             ) {
//               next.addPaywallsByPostId({ [op.postId]: res.data.paywallsByKey });
//             }
//             if (
//               op.lockedPaywallsByPostId &&
//               Object.keys(op.lockedPaywallsByPostId).length > 0
//             ) {
//               next.addLockedPaywallsByPostId(op.lockedPaywallsByPostId);
//             }
//           }
//           break;
//         }

//         case StreamTopic.POSTS_UPDATED: {
//           if (payload.kind !== 'post') break;
//           // NOTE: 업데이트 실시간 반영은 사용자 UX를 깨트리므로 비활성화
//           // for (const op of payload.ops) {
//           //   if (op.op === 'remove') {
//           //     useFeedStore.getState().removePostEverywhere(op.postId);
//           //     continue;
//           //   }
//           //   useFeedStore.getState().applyPostPatch(op.postId, op.post);
//           //   if (
//           //     op.lockedPaywallsByPostId &&
//           //     Object.keys(op.lockedPaywallsByPostId).length > 0
//           //   ) {
//           //     useFeedStore
//           //       .getState()
//           //       .addLockedPaywallsByPostId(op.lockedPaywallsByPostId);
//           //   }
//           // }
//           break;
//         }
//         case StreamTopic.COMMENTS_ADDED: {
//           if (payload.kind !== 'comment') break;
//           for (const op of payload.ops) {
//             if (op.op !== 'push') continue;
//             useFeedStore.getState().incrementPostCommentCount(op.postId, 1);
//             const cs = useCommentsStore.getState();
//             if (cs.postId !== op.postId) continue;

//             if (op.comment.parentCommentId) {
//               const replyRes = await repliesList({
//                 postId: op.postId,
//                 parentCommentId: op.comment.parentCommentId,
//                 orderBy: 'desc',
//                 limit: 1,
//               });
//               if (replyRes.ok && replyRes.data.items?.[0]?.id === op.commentId) {
//                 useCommentsStore.getState().setAddedReply(replyRes.data.items[0]);
//               }
//               continue;
//             }
//             const listRes = await commentsList({
//               postId: op.postId,
//               orderBy: 'desc',
//               limit: 1,
//             });
//             if (listRes.ok === false || !listRes.data.items?.length) continue;
//             const item = listRes.data.items[0];
//             if (item.id !== op.commentId) continue;
//             useCommentsStore.getState().appendComment(op.postId, item);
//           }
//           break;
//         }

//         case StreamTopic.COMMENTS_REMOVED: {
//           if (payload.kind !== 'comment') break;
//           for (const op of payload.ops) {
//             if (op.op !== 'remove') continue;
//             useFeedStore.getState().incrementPostCommentCount(op.postId, -1);
//             useCommentsStore.getState().removeCommentById(op.postId, op.commentId);
//           }
//           break;
//         }

//         case StreamTopic.COMMENTS_UPDATED: {
//           if (payload.kind !== 'comment') break;
//           for (const op of payload.ops) {
//             if (op.op !== 'upsert') continue;
//             const { comment } = op;
//             const patch = {
//               content: comment.content,
//               replyCount: comment.replyCount,
//               reactionCount: comment.reactionCount,
//               likeCount: comment.likeCount,
//               updatedAt: comment.updatedAt,
//               status: comment.status as SafeComment['status'],
//             };
//             useCommentsStore.getState().patchComment(op.postId, op.commentId, patch);
//             if (comment.parentCommentId) {
//               const commentsStore = useCommentsStore.getState();
//               const parentBefore = commentsStore.comments?.find(
//                 (c) => c.id === comment.parentCommentId,
//               );
//               const hasReplyBefore = !!parentBefore?.replies?.some(
//                 (r) => r.id === op.commentId,
//               );
//               commentsStore.patchReply(
//                 op.postId,
//                 op.commentId,
//                 patch as Partial<SafeReplyComment>,
//               );
//               if (!hasReplyBefore) {
//                 const replyRes = await repliesList({
//                   postId: op.postId,
//                   parentCommentId: comment.parentCommentId,
//                   orderBy: 'desc',
//                   limit: 1,
//                 });
//                 if (replyRes.ok && replyRes.data.items?.[0]?.id === op.commentId) {
//                   commentsStore.setAddedReply(replyRes.data.items[0]);
//                 }
//               }
//               const parent = commentsStore.comments?.find((c) =>
//                 c.replies?.some((r) => r.id === op.commentId),
//               );
//               const targetReply = parent?.replies.find((r) => r.id === op.commentId);
//               if (targetReply) {
//                 commentsStore.setEditedReply({
//                   ...targetReply,
//                   ...(patch as Partial<SafeReplyComment>),
//                 });
//               }
//             }
//           }
//           break;
//         }

//         case StreamTopic.REACTIONS_ADDED:
//         case StreamTopic.REACTIONS_REMOVED: {
//           if (payload.kind !== 'reaction') break;
//           const { bucket } = payload;
//           for (const op of payload.ops) {
//             if (op.op !== 'sync') continue;
//             if (op.targetType === 'post') {
//               useFeedStore.getState().applyReactionSummaryToPost(op.targetId, op.summary);
//             } else if (op.targetType === 'comment') {
//               const postId = bucket.postId;
//               if (!postId) continue;
//               const patch = {
//                 reactionCount: op.summary.reactionCount,
//                 likeCount: op.summary.likeCount,
//                 reactions: summaryToReactions(
//                   op.summary.byKind,
//                 ) as SafeComment['reactions'],
//               };
//               const commentsStore = useCommentsStore.getState();
//               commentsStore.patchComment(postId, op.targetId, patch);
//               const isTopLevel = commentsStore.comments?.some(
//                 (c) => c.id === op.targetId,
//               );
//               if (!isTopLevel) {
//                 commentsStore.patchReply(
//                   postId,
//                   op.targetId,
//                   patch as Partial<SafeReplyComment>,
//                 );
//                 const parent = commentsStore.comments?.find((c) =>
//                   c.replies?.some((r) => r.id === op.targetId),
//                 );
//                 const targetReply = parent?.replies.find((r) => r.id === op.targetId);
//                 if (targetReply) {
//                   commentsStore.setEditedReply({
//                     ...targetReply,
//                     ...(patch as Partial<SafeReplyComment>),
//                   });
//                 }
//               }
//             }
//           }
//           break;
//         }

//         // * 알림
//         case StreamTopic.NOTIFICATIONS: {
//           if (payload.kind !== 'notification') break;
//           const incoming = payload.ops
//             .filter((op) => op.op === 'push' || op.op === 'upsert')
//             .map((op) => op.notification);
//           if (incoming.length === 0) break;
//           const sorted = [...incoming].sort(
//             (a, b) =>
//               new Date(notificationActivityAt(b)).getTime() -
//               new Date(notificationActivityAt(a)).getTime(),
//           );
//           const notificationStore = useNotificationStore.getState();
//           notificationStore.prependNotifications(sorted);
//           if (typeof payload.unreadCount === 'number') {
//             notificationStore.setUnreadNotificationsCount(payload.unreadCount);
//           } else {
//             const count = await safeFetch<number>('/api/notifications/unread/count', {
//               credentials: 'include',
//               cache: 'no-store',
//             });
//             if (count.ok && typeof count.data === 'number')
//               useNotificationStore.getState().setUnreadNotificationsCount(count.data);
//           }
//           break;
//         }

//         default:
//           break;
//       }
//     })();
//   }, []);

//   useSSE<SseHubData<StreamQueuePayloadData>>('/stream/sub', sseCallback);

//   return {
//     store,
//   };
// }
