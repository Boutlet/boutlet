import type { loader as RootLoader } from '~/root';
import type { loader as AiMessageListLoader } from '~/routes/ai/ai-message-list';

import type useAi from '../use-ai';

export type AiType = ReturnType<typeof useAi>;

export type ClientAiChat = Awaited<
  Awaited<ReturnType<typeof RootLoader>>['data']['recentlyAiChats']
>[number] & { messages?: ClientAiMessage[] };

export type ClientAiMessage = Exclude<
  Awaited<ReturnType<typeof AiMessageListLoader>>,
  Response
>['items'][number];
