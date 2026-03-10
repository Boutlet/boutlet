// import { AvatarEventType } from '@prisma/client';
// import {
//   type ActionFunctionArgs,
//   type LoaderFunctionArgs,
//   redirectDocument,
// } from 'react-router';

// import { prisma } from '~/.server/db/prisma/prisma';
// import {
//   InvalidException,
//   MethodNotAllowedException,
//   UnauthorizedException,
// } from '~/.server/lib/exceptions';
// import {
//   handleServerError,
//   validateJsonData,
//   validateSearchParams,
// } from '~/.server/lib/utils';
// import {
//   type NotificationsListSchema,
//   notificationsListSchema,
// } from '~/.server/schemas/notifications';
// import { type UpdateUser, updateUserSchema } from '~/.server/schemas/users';
// import { clearUserSession, userIdFromSession } from '~/.server/services/session.service';
// import { findNotifications } from '~/.server/services/users/notifications.service';
// import {
//   CONTAINS_HANGUL_JAMO_REGEX,
//   START_LETTER_REGEX,
//   USER_NAME_REGEX,
// } from '~/common/regex';

// export const logout = async ({ request }: LoaderFunctionArgs) => {
//   try {
//     const setCookie = await clearUserSession(request);
//     return redirectDocument('/', { headers: { 'Set-Cookie': setCookie } });
//   } catch (error) {
//     return handleServerError(error);
//   }
// };

// export const avatarList = async ({ request }: LoaderFunctionArgs) => {
//   try {
//     const userId = await userIdFromSession(request);
//     if (!userId) {
//       throw new UnauthorizedException();
//     }
//     return prisma.avatar.findMany({
//       where: { userId },
//       orderBy: { createdAt: 'desc' },
//     });
//   } catch (error) {
//     return handleServerError(error);
//   }
// };

// export const userAction = async ({ request }: ActionFunctionArgs) => {
//   try {
//     const userId = await userIdFromSession(request);
//     if (!userId) {
//       throw new UnauthorizedException();
//     }
//     switch (request.method) {
//       case 'PUT': {
//         let { avatarId, name, bio } = await validateJsonData<UpdateUser>(
//           request,
//           updateUserSchema,
//         );
//         name = name?.trim();
//         bio = bio?.trim();
//         if (name) {
//           if (!START_LETTER_REGEX.test(name)) {
//             throw new InvalidException('must start with an English letter', 'name');
//           }
//           if (CONTAINS_HANGUL_JAMO_REGEX.test(name)) {
//             throw new InvalidException('must not contain Hangul Jamo characters', 'name');
//           }
//           if (USER_NAME_REGEX.test(name) === false) {
//             throw new InvalidException('must match the required pattern', 'name');
//           }
//         }
//         await prisma.$transaction(async (tx) => {
//           const { currentAvatarId } = await tx.user.findUnique({
//             where: { id: userId },
//             select: { currentAvatarId: true },
//           });
//           await tx.user.update({
//             where: { id: userId },
//             data: {
//               ...(avatarId === null && { currentAvatarId: null }),
//               ...(avatarId !== null && { currentAvatarId: avatarId }),
//               ...(name !== undefined && { name }),
//               ...(bio !== undefined && { bio }),
//             },
//           });
//           if (avatarId === null) {
//             await tx.avatarEvent.create({
//               data: {
//                 avatarId: currentAvatarId,
//                 type: AvatarEventType.unsetAsCurrent,
//               },
//             });
//           }
//           if (avatarId) {
//             await tx.avatarEvent.create({
//               data: {
//                 avatarId,
//                 type: AvatarEventType.setAsCurrent,
//               },
//             });
//           }
//         });
//         const user = await prisma.user.findUnique({
//           where: { id: userId },
//           include: { currentAvatar: true },
//         });
//         return { user };
//       }

//       default: {
//         throw new MethodNotAllowedException();
//       }
//     }
//   } catch (error) {
//     return handleServerError(error);
//   }
// };

// export const notificationsLoader = async ({ request }: LoaderFunctionArgs) => {
//   try {
//     const userId = await userIdFromSession(request);
//     if (!userId) {
//       throw new UnauthorizedException();
//     }
//     const { orderBy, offset, limit } = validateSearchParams<NotificationsListSchema>(
//       request,
//       notificationsListSchema,
//     );
//     return findNotifications({
//       recipientId: userId,
//       orderBy,
//       offset,
//       limit,
//     });
//   } catch (error) {
//     return handleServerError(error);
//   }
// };

// export const notificationsAction = async ({ request }: ActionFunctionArgs) => {
//   try {
//     const userId = await userIdFromSession(request);
//     if (!userId) {
//       throw new UnauthorizedException();
//     }
//     switch (request.method) {
//       // 모든 알림 읽음 처리
//       case 'PUT': {
//         await prisma.notification.updateMany({
//           where: {
//             recipientId: userId,
//             readAt: null,
//           },
//           data: {
//             readAt: new Date(),
//           },
//         });
//         return { success: true };
//       }

//       default: {
//         throw new MethodNotAllowedException();
//       }
//     }
//   } catch (error) {
//     return handleServerError(error);
//   }
// };
