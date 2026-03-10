// import {
//   type AiChat,
//   AiChatMode,
//   AiChatStatus,
//   type AiMessage,
//   AiMessageStatus,
//   AiPlanType,
//   AiRole,
//   type AiUsage,
// } from '@prisma/client';
// import dayjs from 'dayjs';
// import utc from 'dayjs/plugin/utc';

// import { prisma } from '~/.server/db/prisma/prisma';
// import { ForbiddenException } from '~/.server/lib/exceptions';
// import { toJson } from '~/.server/lib/utils';

// import { languageCookie } from '../cookie.service';
// import { getVisitor } from '../visitor/visitor.service';
// import { createAiChat } from './ai-chat.service';
// import { findOrCreateAiUsage } from './ai-usage.service';
// import { makeAnswerStream } from './assistant.service';

// dayjs.extend(utc);

// interface AiPromptArgs {
//   request: Request;
//   aiChatId?: string;
//   mode?: AiChatMode;
//   text: string;
//   checkOnly?: boolean;
// }

// export const aiPromptStream = async ({
//   request,
//   aiChatId,
//   mode,
//   text,
//   checkOnly,
// }: AiPromptArgs) => {
//   const [visitor, { language }] = await Promise.all([
//     getVisitor(request),
//     languageCookie(request),
//   ]);
//   let aiUsage: AiUsage;
//   let aiChat: AiChat;
//   let messageHistory: AiMessage[] = [];
//   let askMessage: AiMessage;
//   let answerDraft: AiMessage;

//   // AI 사용량 찾기 또는 생성, 일일 초기화 시간 체크
//   aiUsage = await findOrCreateAiUsage({ visitorId: visitor.id });
//   const startOfToday = dayjs().utc().startOf('day');
//   if (startOfToday.isAfter(aiUsage.lastResetDate)) {
//     aiUsage = await prisma.aiUsage.update({
//       where: { id: aiUsage.id },
//       data: {
//         ...(startOfToday.isAfter(aiUsage.lastResetDate) && {
//           dailyMessages: 0,
//           dailyAnswers: 0,
//           dailyTokens: 0,
//           dailyCost: 0,
//           lastResetDate: new Date(),
//         }),
//       },
//     });
//   }

//   // AI 무료 사용자가 일일 제한 초과한 경우
//   if (
//     aiUsage.planType === AiPlanType.free &&
//     aiUsage.dailyTokens > aiUsage.dailyFreeTokens
//   ) {
//     // TODO: 무료 제한 초과 시 크레딧 사용 및 코스트 책정
//     throw new ForbiddenException('AI 무료 사용량이 초과되었습니다.');
//   }

//   // AI 일일 최대 사용량 초과한 경우
//   // NOTE: 매크로 방지 및 시스템 보호
//   if (aiUsage.dailyTokens > aiUsage.dailyMaxTokens) {
//     throw new ForbiddenException('AI 일일 최대 사용량이 초과되었습니다.');
//   }

//   // 체크 모드일 때 더 이상 진행하지 않고 조기 종료
//   if (checkOnly) return toJson({ status: 'ok' });

//   await prisma.$transaction(async (tx) => {
//     // AI 챗 세션 찾기 또는 생성
//     aiChat = await (aiChatId
//       ? tx.aiChat.findUnique({ where: { id: aiChatId, closedAt: null } })
//       : createAiChat({ tx, visitorId: visitor.id, mode }));

//     // AI 챗 세션이 사용가능한 상태인지 확인
//     if (
//       !aiChat ||
//       (aiChat.status !== AiChatStatus.idle && aiChat.status !== AiChatStatus.error)
//     ) {
//       throw new ForbiddenException('AI 챗 세션이 사용 불가능합니다.');
//     }

//     // AI 챗 세션 asked로 업데이트하고 메세지 히스토리 가져오기
//     aiChat = await tx.aiChat.update({
//       where: { id: aiChat.id },
//       include: {
//         messages: {
//           where: { OR: [{ role: AiRole.user }, { role: AiRole.model }] },
//           orderBy: { createdAt: 'asc' },
//           select: { role: true, text: true, createdAt: true },
//         },
//       },
//       data: {
//         status: AiChatStatus.asked,
//         lastAskedAt: new Date(),
//       },
//     });

//     messageHistory = aiChatId
//       ? (aiChat as AiChat & { messages: AiMessage[] }).messages
//       : [];

//     // AI 질문 메시지 생성
//     askMessage = await tx.aiMessage.create({
//       data: {
//         aiChatId: aiChat.id,
//         mode: aiChat.mode,
//         text,
//         role: AiRole.user,
//         page: visitor.currentPage,
//         search: visitor.currentSearch,
//         status: AiMessageStatus.completed,
//       },
//     });
//     // AI 답변 초안 생성
//     answerDraft = await tx.aiMessage.create({
//       data: {
//         aiChatId: aiChat.id,
//         mode: aiChat.mode,
//         role: AiRole.model,
//         text: '', // 초안 상태
//         ...(aiChat.mode === AiChatMode.agent && { turn: 0 }),
//         page: visitor.currentPage,
//         search: visitor.currentSearch,
//         status: AiMessageStatus.waiting,
//       },
//     });

//     // AI 챗, 메세지 사용량 카운트
//     await tx.aiUsage.update({
//       where: { id: aiUsage.id },
//       data: {
//         ...(!aiChatId && { totalChats: { increment: 1 } }),
//         totalMessages: { increment: 2 }, // 질문 + 답변 초안
//         dailyMessages: { increment: 2 }, // 질문 + 답변 초안
//         ...(!aiUsage.firstUsedAt && { firstUsedAt: new Date() }),
//       },
//     });
//   });

//   // AI 답변 스트림 생성
//   // NOTE: 리액트라우터 서버에서는 chat 모드 형태의 답변만 가능
//   const stream = await makeAnswerStream({
//     messageHistory,
//     askMessage,
//     answerId: answerDraft.id,
//     needTitle: !!aiChat.title,
//     language,
//     aiUsageId: aiUsage.id,
//   });

//   return new Response(stream, {
//     headers: {
//       'Content-Type': 'text/event-stream',
//       'Cache-Control': 'no-cache',
//       Connection: 'keep-alive',
//       'Access-Control-Allow-Origin': '*',
//       'Access-Control-Allow-Headers': 'Cache-Control',
//     },
//   });
// };
