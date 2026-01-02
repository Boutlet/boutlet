import { useCallback } from 'react';

import { StreamTopic } from '~/common/stream-topics';
import type { SseHubData } from '~/common/types';
import { useSSE } from '~/hooks/use-sse';
import { useFeedStore } from '~/stores/use-feed-store';
import { useStreamStore } from '~/stores/use-stream-store';

export default function useStream() {
  // * 데이터 및 초기화
  const store = useStreamStore();
  const feedStore = useFeedStore();

  // * SSE 연결
  const sseCallback = useCallback(({ data }: { data: SseHubData<any> }) => {
    switch (data.topic) {
      case StreamTopic.CRYPTO_RESEARCH: {
        store.handleAddCryptoResearch(data.data);
        break;
      }
      case StreamTopic.POSTS_UPDATED: {
        if (data?.data?.posts?.items && data.data.posts.items.length > 0) {
          store.handleSetUpdatedSocials(data.data.posts.items);
          feedStore.updatePosts(data.data.posts.items);
        }
        break;
      }
      case StreamTopic.COMMENTS_UPDATED: {
        if (data?.data?.updatedComments) {
          store.handleSetUpdatedComments(data.data.updatedComments);
        }
        break;
      }
      case StreamTopic.COMMENTS_ADDED: {
        if (data?.data?.addedSocialComments) {
          store.handleSetAddedComments(data.data.addedSocialComments);
        }
        break;
      }
      case StreamTopic.COMMENTS_REMOVED: {
        if (data?.data?.removedSocialComments) {
          store.handleSetRemovedComments(data.data.removedSocialComments);
        }
        break;
      }
      case StreamTopic.SOCIAL_COMMENT_ADDED:
      case StreamTopic.SOCIAL_COMMENT_REMOVED:
      case StreamTopic.SOCIAL_REACTION_ADDED:
      case StreamTopic.SOCIAL_REACTION_REMOVED:
      default: {
        break;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useSSE<SseHubData<any>>('/stream/sub', sseCallback);

  return {
    store,
  };
}
