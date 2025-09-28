/* eslint-disable react-hooks/exhaustive-deps */
import { AiChatMode } from '@prisma/client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useRouteLoaderData } from 'react-router';

import { AiStreamType } from '~/common/constants';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import clientCache from '~/lib/client-cache';
import { debounce, formatQuery } from '~/lib/utils';
import type { loader } from '~/root';
import type { action as AiChatAction } from '~/routes/ai/ai-chat';
import type { loader as AiChatListLoader } from '~/routes/ai/ai-chat-list';
import type { loader as AiMessageListLoader } from '~/routes/ai/ai-message-list';
import { useGlobalPromptStore } from '~/stores/use-global-prompt-store';

import type { ClientAiChat, ClientAiMessage } from './types/ai';

const KEY_AI_MESSAGES = 'ai-messages';

export default function useAi() {
  const isInitialized = useRef(false);
  // 최근 AI 챗 세션 리스트
  const [recentlyAiChats, setRecentlyAiChats] = useState<ClientAiChat[]>([]);
  // 활성화된 AI 챗 세션
  const [activeAiChat, setActiveAiChat] = useState<ClientAiChat | null>(null);
  const prevActiveAiChatId = useRef<string | null>(null);
  const [aiMessages, setAiMessages] = useState<ClientAiMessage[]>([]);
  const [_, setAiMessageCursor] = useState<string | null>(null);
  const { recentlyAiChats: initialAiChats } = useRouteLoaderData<typeof loader>('root');
  useEffect(() => {
    initialAiChats.then((data) => {
      setRecentlyAiChats(data);
      isInitialized.current = true;
    });
  }, [initialAiChats]);

  const { fetcher: aiChatListFetcher } = useEasyFetcher<typeof AiChatListLoader>(
    (data) => {
      if (data.message) return console.error(data.message);
      setRecentlyAiChats(data.items);
    },
  );
  const { fetcher: aiChatFetcher, isLoading: isAiChatLoading } = useEasyFetcher<
    typeof AiChatAction
  >((data) => {
    if (data.message) return console.error(data.message);
    if (activeAiChat?.id !== data.id) {
      setActiveAiChat(data);
    }
  });
  const { fetcher: aiMessageListFetcher, isLoading: isAiMessageListLoading } =
    useEasyFetcher<typeof AiMessageListLoader>((data) => {
      if (data.message) return console.error(data.message);
      if (data.items && data.items.length > 0) {
        if (
          aiMessages[0]?.id &&
          data.items[0].id === aiMessages[0]?.id &&
          data.items[data.items.length - 1].id === aiMessages[aiMessages.length - 1]?.id
        )
          return;
        setAiMessages(data.items);
        clientCache.set(`${KEY_AI_MESSAGES}:${data.items[0]?.aiChatId}`, data.items);
      }
      if (data.cursor) {
        setAiMessageCursor(data.cursor);
      } else {
        setAiMessageCursor(null);
      }
    });
  const changeActiveAiChat = (aiChat?: ClientAiChat) => {
    if (aiChat?.id === activeAiChat?.id) return;
    setAiMessages([]);
    setAiMessageCursor(null);
    setError(null);
    if (!aiChat) {
      setActiveAiChat(null);
      prevActiveAiChatId.current = null;
      return;
    }
    if (aiChat.id === prevActiveAiChatId.current) return;
    const cached = clientCache.get<ClientAiMessage[]>(`${KEY_AI_MESSAGES}:${aiChat.id}`);
    if (cached) setAiMessages(cached);
    aiMessageListFetcher.load(`/ai/messages?${formatQuery({ aiChatId: aiChat.id })}`);
    setActiveAiChat(aiChat);
    prevActiveAiChatId.current = aiChat.id;
  };
  const debouncedSetAiMode = useCallback(
    debounce((aiChatId: string, mode: string) => {
      aiChatFetcher.submit(
        { mode },
        {
          method: 'put',
          action: `/ai/chats/${aiChatId}`,
          encType: 'application/json',
        },
      );
    }, 300),
    [],
  );

  // AI 생각
  const [thoughts, setThoughts] = useState<string[]>([]);

  // AI 메세지 피드백
  const debouncedSetFeedback = useCallback(
    debounce((messageId: string, feedback: string | null) => {
      fetch(`/ai/messages/${messageId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedback }),
      }).catch((err) => console.error(err));
    }, 300),
    [],
  );

  // 에러
  const [error, setError] = useState<string | null>(null);

  // AI 프롬프트 스트림
  const [isStreaming, setIsStreaming] = useState(false);
  const submit = useCallback(
    async (text: string, mode: string, activeChatId?: string) => {
      if (isStreaming) return;
      setIsStreaming(true);
      if (!activeChatId) {
        flushSync(() => {
          setAiMessages([]);
          changeActiveAiChat(null);
        });
      }
      const query = formatQuery({
        aiChatId: activeChatId,
        mode,
        text,
      });
      // SSE 연결 전 유효성 검사 체크
      const check = await fetch(`/ai/prompt?${query}&checkOnly=true`);
      if (!check.ok) {
        const result = await check.json();
        setIsStreaming(false);
        setError(result.message ?? 'UNKNOWN ERROR');
        return;
      }
      // 유저 메세지 낙관적 업데이트 (이후 스트림으로 업데이트)
      setAiMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          mode: mode === 'chat' ? 'chat' : 'agent',
          role: 'user',
          text,
          isError: false,
          status: 'completed',
          createdAt: new Date(),
          updatedAt: new Date(),
        } as ClientAiMessage,
      ]);
      // 생각과 에러 초기화
      setThoughts([]);
      setError(null);
      try {
        // SSE 연결
        const eventSource = new EventSource(`/ai/prompt?${query}`);
        eventSource.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            switch (data.type as AiStreamType) {
              // 스트림 시작: 메세지 초기화
              case AiStreamType.START: {
                setAiMessages((prev) => [
                  ...prev.slice(0, -1),
                  data.askMessage,
                  data.answerMessage,
                ]);
                clientCache.set(`${KEY_AI_MESSAGES}:${data.askMessage.aiChatId}`, [
                  ...aiMessages,
                  data.askMessage,
                ]);
              }
              // 답변 생각 조각
              case AiStreamType.THOUGHTS: {
                if (data.text) {
                  setThoughts((prev) => [...prev, data.text]);
                }
                break;
              }
              // 답변 조각
              case AiStreamType.CHUNK: {
                if (data.text) {
                  setAiMessages((prev) => {
                    const lastMessage = prev[prev.length - 1];
                    if (lastMessage && lastMessage.role === 'model') {
                      return [
                        ...prev.slice(0, -1),
                        { ...lastMessage, text: lastMessage.text + data.text },
                      ];
                    }
                    return prev;
                  });
                }
                break;
              }
              // 커맨드
              case AiStreamType.COMMAND: {
                if (data.text) {
                  setAiMessages((prev) => {
                    const lastMessage = prev[prev.length - 1];
                    if (lastMessage && lastMessage.role === 'model') {
                      return [
                        ...prev.slice(0, -1),
                        {
                          ...lastMessage,
                          type: 'command',
                          text: data.text,
                          metadata: data.metadata,
                        },
                      ];
                    }
                    return prev;
                  });
                }
                break;
              }
              // 스트림 종료: 메세지 최종화 및 챗 세션 갱신
              case AiStreamType.END: {
                if (data.answerMessage) {
                  setAiMessages((prev) => [...prev.slice(0, -1), data.answerMessage]);
                }
                eventSource.close();
                aiChatListFetcher.load(
                  `/ai/chats?${formatQuery({ limit: 8, offset: 0 })}`,
                );
                aiChatFetcher.load(`/ai/chats/${data.answerMessage.aiChatId}`);
                clientCache.set(`${KEY_AI_MESSAGES}:${data.answerMessage.aiChatId}`, [
                  ...aiMessages,
                  data.answerMessage,
                ]);
                setIsStreaming(() => false);
                break;
              }
              // 스트림 에러 발생
              case AiStreamType.ERROR: {
                console.error('Stream error:', data.error);
                eventSource.close();
                setIsStreaming(false);
                const error = JSON.parse(data.error);
                // TODO: 에러 세분화
                setError(error.error.status ?? error.error.message ?? data.error);
                break;
              }
            }
          } catch (err) {
            console.error('Failed to parse message:', err);
          }
        };
        eventSource.onerror = (error) => {
          console.error('EventSource failed:', error);
          eventSource.close();
          setIsStreaming(false);
          // TODO: 에러 메세지 다국어 적용
          setError('AI 프롬프트 전송에 실패했습니다. 잠시 후에 다시 시도해 주세요.');
        };
      } catch (error) {
        console.error('Failed to start stream:', error);
        setIsStreaming(false);
      }
    },
    [isStreaming],
  );

  // TODO: 임시 글로벌 프롬프트
  const { setGlobalPrompt } = useGlobalPromptStore();
  useEffect(() => {
    setGlobalPrompt((text: string) => {
      return submit(text, AiChatMode.agent);
    });
  }, [submit]);

  return {
    recentlyAiChats,
    activeAiChat,
    changeActiveAiChat,
    isAiChatLoading,
    isAiMessageListLoading,
    thoughts,
    aiMessages,
    changeAiMode: debouncedSetAiMode,
    handleFeedback: debouncedSetFeedback,
    error,
    submit,
    isStreaming,
  };
}
