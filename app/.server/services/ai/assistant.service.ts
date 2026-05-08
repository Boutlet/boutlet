// import type { Content, GenerateContentResponseUsageMetadata } from '@google/genai';
// import { AiChatStatus, type AiMessage, AiMessageStatus } from '@prisma/client';

// import { prisma } from '~/.server/db/prisma/prisma';
// import type { Language } from '~/common/config';
// import { AiStreamType } from '~/common/constants';

// import type { UsedAiModel } from './ai';
// import { generateAiChatTitle } from './ai-chat-title.service';
// import { geminiChatStream } from './gemini.service';

// const model = 'gemini-2.0-flash';
// const chatInstruction = ``;

// interface MakerAnswerArgs {
//   messageHistory: AiMessage[];
//   askMessage: AiMessage;
//   answerId: string;
//   needTitle: boolean;
//   language: Language;
//   aiUsageId: string;
// }

// export const makeAnswerStream = async ({
//   messageHistory,
//   askMessage,
//   answerId,
//   needTitle,
//   language,
//   aiUsageId,
// }: MakerAnswerArgs) => {
//   const history: Content[] = messageHistory
//     .slice(-20) // 최근 20개까지만
//     .map((message) => ({
//       role: message.role,
//       parts: [{ text: message.text }],
//     }));
//   const contents: Content[] = [
//     ...history,
//     { role: 'user', parts: [{ text: askMessage.text }] },
//   ];
//   const startTime = Date.now();

//   let response: Awaited<ReturnType<typeof geminiChatStream>>;
//   try {
//     response = await geminiChatStream({
//       model,
//       history,
//       message: askMessage.text,
//       config: {
//         temperature: 0.2,
//         systemInstruction: chatInstruction,
//       },
//     });
//   } catch (error) {
//     console.error(error);
//     const endedAt = new Date();
//     await prisma.aiMessage.update({
//       where: { id: answerId },
//       data: {
//         isError: true,
//         errorMessage: error.message,
//         errorAt: endedAt,
//         status: AiMessageStatus.error,
//         metadata: {
//           error: {
//             message: error.message,
//             stack: error.stack,
//             ...(error.code && { code: error.code }),
//             ...(error.status && { status: error.status }),
//           },
//         },
//       },
//     });
//     await prisma.aiChat.update({
//       where: { id: askMessage.aiChatId },
//       data: {
//         errorCount: { increment: 1 },
//         errorAt: endedAt,
//         status: AiChatStatus.error,
//       },
//     });
//     throw error;
//   }

//   const endTime = Date.now();
//   const responseTime = endTime - startTime;
//   const answerModel: UsedAiModel = {
//     model,
//     action: 'answering',
//     askText: askMessage.text,
//     askedAt: new Date(startTime).toISOString(),
//     responseTime,
//     contents,
//     thoughts: [],
//     answers: [],
//   };
//   let [answerMessage, aiChat] = await Promise.all([
//     prisma.aiMessage.update({
//       where: { id: answerId },
//       data: {
//         responseTime,
//         models: [answerModel as any],
//         streamStartedAt: new Date(),
//         status: AiMessageStatus.streaming,
//       },
//     }),
//     prisma.aiChat.update({
//       where: { id: askMessage.aiChatId, closedAt: null },
//       data: { status: AiChatStatus.answering },
//     }),
//   ]);

//   // 스트림 생성
//   const encoder = new TextEncoder();
//   const stream = new ReadableStream({
//     async start(controller) {
//       try {
//         // 시작 데이터 전송
//         const askData = `data: ${JSON.stringify({
//           aiChat,
//           askMessage,
//           answerMessage,
//           type: AiStreamType.START,
//         })}\n\n`;
//         controller.enqueue(encoder.encode(askData));

//         // 스트림 데이터 전송
//         let usageMetadata: GenerateContentResponseUsageMetadata = null;
//         for await (const chunk of response) {
//           if (chunk?.candidates?.[0].content.parts) {
//             chunk?.candidates?.[0].content.parts.forEach((part) => {
//               if (part.thought) {
//                 answerModel.thoughts.push(part.text);
//               }
//             });
//           }
//           if (chunk.text) {
//             const data = `data: ${JSON.stringify({
//               text: chunk.text,
//               type: AiStreamType.CHUNK,
//             })}\n\n`;
//             controller.enqueue(encoder.encode(data));
//             answerModel.answers.push(chunk.text);
//           }
//           if (chunk.usageMetadata) {
//             usageMetadata = chunk.usageMetadata;
//           }
//         }

//         // 스트림 완료
//         const answerText = answerModel.answers.join('');
//         const endedAt = new Date();

//         // 답변 메시지 업데이트
//         answerMessage = await prisma.aiMessage.update({
//           where: { id: answerId },
//           data: {
//             text: answerText,
//             inputTokens: usageMetadata?.promptTokenCount || 0,
//             outputTokens: usageMetadata?.candidatesTokenCount || 0,
//             totalTokens: usageMetadata?.totalTokenCount || 0,
//             models: [answerModel as any],
//             streamEndedAt: endedAt,
//             completedAt: endedAt,
//             status: AiMessageStatus.completed,
//           },
//         });

//         // aiChat 업데이트
//         let title: string;
//         if (needTitle) {
//           title = await generateAiChatTitle(answerMessage.text, language);
//         }
//         aiChat = await prisma.aiChat.update({
//           where: { id: aiChat.id },
//           data: {
//             ...(needTitle && { title }),
//             answerCount: { increment: 1 },
//             avgResponseTime: aiChat.avgResponseTime
//               ? Math.floor(
//                   (aiChat.avgResponseTime * aiChat.answerCount + responseTime) /
//                     (aiChat.answerCount + 1),
//                 )
//               : responseTime,
//             totalTokens: aiChat.totalTokens + answerMessage.totalTokens,
//             lastAnsweredAt: endedAt,
//             status: AiChatStatus.idle,
//           },
//         });

//         // aiUsage 업데이트
//         const aiUsage = await prisma.aiUsage.findUnique({
//           where: { id: aiUsageId },
//         });
//         const prevModelUsage = aiUsage.modelUsage?.[answerModel.model];
//         await prisma.aiUsage.update({
//           where: { id: aiUsageId },
//           data: {
//             totalAnswers: { increment: 1 },
//             totalTokens: { increment: answerMessage.totalTokens },
//             dailyAnswers: { increment: 1 },
//             dailyTokens: { increment: answerMessage.totalTokens },
//             lastUsedAt: endedAt,
//             modelUsage: {
//               // eslint-disable-next-line @typescript-eslint/no-empty-object-type
//               ...(aiUsage.modelUsage as {}),
//               [answerModel.model]: {
//                 inputTokens: prevModelUsage?.inputTokens
//                   ? prevModelUsage.inputTokens + answerMessage.inputTokens
//                   : answerMessage.inputTokens,
//                 outputTokens: prevModelUsage?.outputTokens
//                   ? prevModelUsage.outputTokens + answerMessage.outputTokens
//                   : answerMessage.outputTokens,
//                 totalTokens: prevModelUsage?.totalTokens
//                   ? prevModelUsage.totalTokens + answerMessage.totalTokens
//                   : answerMessage.totalTokens,
//               },
//             },
//           },
//         });

//         // 완료 데이터 전송
//         const endData = `data: ${JSON.stringify({
//           ...(needTitle && { title }),
//           answerMessage,
//           type: AiStreamType.END,
//         })}\n\n`;
//         controller.enqueue(encoder.encode(endData));
//       } catch (error) {
//         // 에러 처리
//         const endedAt = new Date();
//         await prisma.aiMessage.update({
//           where: { id: answerId },
//           data: {
//             models: [answerModel as any],
//             isError: true,
//             errorMessage: error.message,
//             streamEndedAt: endedAt,
//             errorAt: endedAt,
//             status: AiMessageStatus.error,
//             metadata: {
//               error: {
//                 message: error.message,
//                 stack: error.stack,
//                 ...(error.code && { code: error.code }),
//                 ...(error.status && { status: error.status }),
//               },
//             },
//           },
//         });
//         await prisma.aiChat.update({
//           where: { id: aiChat.id },
//           data: {
//             errorAt: endedAt,
//             status: AiChatStatus.error,
//           },
//         });
//         const errorData = `data: ${JSON.stringify({
//           error: error.message,
//           type: AiStreamType.ERROR,
//         })}\n\n`;
//         controller.enqueue(encoder.encode(errorData));
//       } finally {
//         controller.close();
//       }
//     },
//   });
//   return stream;
// };
