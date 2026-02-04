import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';

import { MethodNotAllowedException } from '~/.server/lib/exceptions';
import {
  handleServerError,
  validateJsonData,
  validateSearchParams,
} from '~/.server/lib/utils';
import {
  type AiPromptSchema,
  aiPromptSchema,
  type FeedbackAiMessageSchema,
  feedbackAiMessageSchema,
  type GetAiChatListSchema,
  getAiChatListSchema,
  type GetAiChatSchema,
  getAiChatSchema,
  type GetAiMessageListSchema,
  getAiMessageListSchema,
  type UpdateAiChatSchema,
  updateAiChatSchema,
} from '~/.server/schemas/ai';
import {
  deleteAiChat,
  findAiChat,
  searchAiChatList,
  searchAiMessageList,
  updateAiChat,
} from '~/.server/services/ai/ai-chat.service';
import { setAiMessageFeedback } from '~/.server/services/ai/ai-message.service';
import { aiPromptStream } from '~/.server/services/ai/prompt.service';
import { visitorIdFromSession } from '~/.server/services/session.service';

// * AI 프롬프트 입력 (스트림 응답)
export const aiPromptLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { aiChatId, mode, text, checkOnly } = validateSearchParams<AiPromptSchema>(
      request,
      aiPromptSchema,
    );
    return aiPromptStream({ request, aiChatId, mode, text, checkOnly });
  } catch (error) {
    return handleServerError(error);
  }
};

// * AI 챗 세션 리스트 조회
export const aiChatListLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const visitorId = await visitorIdFromSession(request);
    const { aiChatIds, limit, offset, keyword } =
      validateSearchParams<GetAiChatListSchema>(request, getAiChatListSchema);
    return searchAiChatList({ visitorId, aiChatIds, limit, offset, keyword });
  } catch (error) {
    return handleServerError(error);
  }
};

// * AI 챗 세션 조회
export const aiChatLoader = async ({ request, params }: LoaderFunctionArgs) => {
  try {
    const visitorId = await visitorIdFromSession(request);
    const { includesMessages } = validateSearchParams<GetAiChatSchema>(
      request,
      getAiChatSchema,
    );
    return findAiChat({ visitorId, aiChatId: params.id, includesMessages });
  } catch (error) {
    return handleServerError(error);
  }
};

// * AI 챗 세션 관리
export const aiChatAction = async ({ request, params }: ActionFunctionArgs) => {
  try {
    const method = request.method;
    switch (method) {
      // * AI 채팅 세션 변경 및 모드 업데이트
      case 'PUT': {
        const { mode } = await validateJsonData<UpdateAiChatSchema>(
          request,
          updateAiChatSchema,
        );
        return updateAiChat({ request, aiChatId: params.id, mode });
      }

      // * AI 채팅 세션 삭제 (close 처리)
      case 'DELETE': {
        return deleteAiChat({ request, aiChatId: params.id });
      }
      default: {
        throw new MethodNotAllowedException();
      }
    }
  } catch (error) {
    return handleServerError(error);
  }
};

// * AI 챗 메세지 리스트 검색
export const aiMessageListLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const visitorId = await visitorIdFromSession(request);
    const { aiChatId, limit, cursor } = validateSearchParams<GetAiMessageListSchema>(
      request,
      getAiMessageListSchema,
    );
    return searchAiMessageList({ visitorId, aiChatId, limit, cursor });
  } catch (error) {
    return handleServerError(error);
  }
};

// * AI 챗 메세지 관리
export const aiMessageAction = async ({ request, params }: ActionFunctionArgs) => {
  try {
    const method = request.method;
    switch (method) {
      // * AI 메세지 피드백 업데이트
      case 'PUT': {
        const { feedback } = await validateJsonData<FeedbackAiMessageSchema>(
          request,
          feedbackAiMessageSchema,
        );
        return setAiMessageFeedback({ request, aiMessageId: params.id, feedback });
      }
    }
  } catch (error) {
    return handleServerError(error);
  }
};
