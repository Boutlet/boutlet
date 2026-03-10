// import type { AiChatMode } from '@prisma/client';

// import { prisma, type PrismaTx } from '~/.server/db/prisma/prisma';
// import { InvalidException, NotFoundException } from '~/.server/lib/exceptions';

// import { getVisitor } from '../visitor/visitor.service';

// // * AI 챗 세션 생성
// interface CreateAiChatArgs {
//   tx?: PrismaTx;
//   visitorId?: string;
//   userId?: string;
//   mode?: AiChatMode;
// }

// export const createAiChat = async ({ tx, visitorId, userId, mode }: CreateAiChatArgs) => {
//   if (!visitorId && !userId) {
//     throw new InvalidException('Either visitorId or userId must be provided');
//   }
//   return (tx || prisma).aiChat.create({
//     data: {
//       mode,
//       ...(visitorId && { visitorId }),
//       ...(userId && { userId }),
//     },
//   });
// };

// // * AI 챗 세션 리스트
// interface FindAiChatListArgs {
//   tx?: PrismaTx;
//   visitorId?: string;
//   userId?: string;
//   aiChatIds?: string[];
//   take?: number;
//   skip?: number;
//   keyword?: string;
// }

// export const findAiChatList = async ({
//   tx,
//   visitorId,
//   userId,
//   aiChatIds,
//   take = 10,
//   skip = 0,
//   keyword,
// }: FindAiChatListArgs) => {
//   if (!visitorId && !userId) {
//     throw new InvalidException('Either visitorId or userId must be provided');
//   }
//   const aiChats = await (tx || prisma).aiChat.findMany({
//     where: {
//       closedAt: null,
//       ...(visitorId && { visitorId }),
//       ...(userId && { userId }),
//       ...(aiChatIds && { id: { in: aiChatIds } }),
//       ...(keyword && { title: { contains: keyword } }),
//     },
//     orderBy: { updatedAt: 'desc' },
//     take,
//     skip,
//   });
//   return aiChats;
// };

// interface SearchAiChatListArgs {
//   tx?: PrismaTx;
//   visitorId?: string;
//   userId?: string;
//   aiChatIds?: string[];
//   keyword?: string;
//   limit?: number;
//   offset?: number;
// }

// export const searchAiChatList = async ({
//   tx,
//   visitorId,
//   userId,
//   aiChatIds,
//   keyword,
//   limit = 10,
//   offset = 0,
// }: SearchAiChatListArgs) => {
//   if (!visitorId && !userId) {
//     throw new InvalidException('Either visitorId or userId must be provided');
//   }

//   const [total, aiChats] = await Promise.all([
//     (tx || prisma).aiChat.count({
//       where: {
//         closedAt: null,
//         ...(visitorId && { visitorId }),
//         ...(userId && { userId }),
//         ...(aiChatIds && { id: { in: aiChatIds } }),
//         ...(keyword && { title: { contains: keyword } }),
//       },
//     }),
//     (tx || prisma).aiChat.findMany({
//       where: {
//         closedAt: null,
//         ...(visitorId && { visitorId }),
//         ...(userId && { userId }),
//         ...(aiChatIds && { id: { in: aiChatIds } }),
//         ...(keyword && { title: { contains: keyword } }),
//       },
//       orderBy: { updatedAt: 'desc' },
//       take: limit + 1,
//       skip: offset,
//     }),
//   ]);

//   return {
//     total,
//     items: aiChats.slice(0, limit),
//     ...(aiChats.length > limit && { offset: offset + limit }), // 다음 오프셋
//   };
// };

// // * AI 챗 세션
// interface FindAiChatArgs {
//   tx?: PrismaTx;
//   visitorId?: string;
//   userId?: string;
//   aiChatId: string;
//   includesMessages?: boolean;
// }

// export const findAiChat = async ({
//   tx,
//   visitorId,
//   userId,
//   aiChatId,
//   includesMessages,
// }: FindAiChatArgs) => {
//   if (!visitorId && !userId) {
//     throw new InvalidException('Either visitorId or userId must be provided');
//   }
//   const aiChat = await (tx || prisma).aiChat.findUnique({
//     where: {
//       closedAt: null,
//       id: aiChatId,
//       ...(visitorId && { visitorId }),
//       ...(userId && { userId }),
//     },
//     ...(includesMessages && {
//       include: {
//         messages: {
//           orderBy: { createdAt: 'asc' },
//         },
//       },
//     }),
//   });
//   if (!aiChat) {
//     throw new NotFoundException(`AI chat session not found: ${aiChatId}`, 'aiChatId');
//   }
//   return aiChat;
// };

// // * AI 챗 메세지 리스트
// interface FindAiMessageArgs {
//   tx?: PrismaTx;
//   aiChatId: string;
//   orderBy?: 'asc' | 'desc';
//   take?: number;
//   skip?: number;
//   cursor?: string;
// }

// export const findAiMessageList = async ({
//   tx,
//   aiChatId,
//   orderBy = 'asc',
//   take = 100,
//   skip = 0,
//   cursor,
// }: FindAiMessageArgs) => {
//   const aiMessages = await (tx || prisma).aiMessage.findMany({
//     where: {
//       aiChatId,
//       status: 'completed', // 완료된 메세지만
//     },
//     orderBy: { createdAt: orderBy },
//     take,
//     skip,
//     ...(cursor && { cursor: { id: cursor } }),
//   });
//   return aiMessages;
// };

// // * AI 챗 메세지 서치
// interface SearchAiMessageArgs {
//   visitorId?: string;
//   userId?: string;
//   aiChatId: string;
//   limit?: number;
//   cursor?: string;
// }

// export const searchAiMessageList = async ({
//   visitorId,
//   userId,
//   aiChatId,
//   limit = 100,
//   cursor,
// }: SearchAiMessageArgs) => {
//   if (!visitorId && !userId) {
//     throw new InvalidException('Either visitorId or userId must be provided');
//   }
//   const aiMessages = await findAiMessageList({
//     aiChatId,
//     orderBy: 'desc',
//     take: limit + 1,
//     skip: cursor ? 1 : 0,
//     ...(cursor && { cursor }),
//   });
//   const nextCursor = aiMessages.length > limit ? aiMessages[limit].id : null;
//   return {
//     items: aiMessages.slice(0, limit).reverse(), // 오름차순으로 반환
//     ...(nextCursor && { cursor: nextCursor }),
//   };
// };

// // * AI 챗 세션 업데이트
// interface UpdateAiChatArgs {
//   request: Request;
//   aiChatId: string;
//   mode?: AiChatMode;
// }

// export const updateAiChat = async ({ request, aiChatId, mode }: UpdateAiChatArgs) => {
//   const { id: visitorId } = await getVisitor(request);
//   // TODO: userId도 체크
//   if (mode) {
//     return prisma.aiChat.update({
//       where: {
//         id: aiChatId,
//         ...(visitorId && { visitorId }),
//       },
//       data: { mode },
//     });
//   }
// };

// // * AI 챗 세션 삭제 (close 처리)
// interface DeleteAiChatArgs {
//   request: Request;
//   aiChatId: string;
// }

// export const deleteAiChat = async ({ request, aiChatId }: DeleteAiChatArgs) => {
//   const { id: visitorId } = await getVisitor(request);
//   // TODO: userId도 체크
//   return prisma.aiChat.update({
//     where: {
//       id: aiChatId,
//       ...(visitorId && { visitorId }),
//     },
//     data: {
//       closedAt: new Date(),
//     },
//   });
// };
