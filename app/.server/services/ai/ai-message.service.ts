// import { prisma } from '~/.server/db/prisma/prisma';
// import { ForbiddenException } from '~/.server/lib/exceptions';

// import { getVisitor } from '../visitor/visitor.service';

// interface SetAiMessageFeedbackArgs {
//   request: Request;
//   aiMessageId: string;
//   feedback: string | null;
// }

// export const setAiMessageFeedback = async ({
//   request,
//   aiMessageId,
//   feedback,
// }: SetAiMessageFeedbackArgs) => {
//   const { id: visitorId } = await getVisitor(request);
//   if (!visitorId) {
//     throw new ForbiddenException('Either visitorId or userId must be provided');
//   }
//   return prisma.aiMessage.update({
//     where: { id: aiMessageId },
//     data: { feedback, feedbackAt: new Date() },
//   });
// };
