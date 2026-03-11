import {
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
  redirectDocument,
} from 'react-router';

import { prisma } from '~/.server/db/prisma/prisma';
import {
  InvalidException,
  MethodNotAllowedException,
  UnauthorizedException,
} from '~/.server/lib/exceptions';
import {
  handleServerError,
  validateJsonData,
  // validateSearchParams,
} from '~/.server/lib/utils';
// import {
//   type NotificationsListSchema,
//   notificationsListSchema,
// } from '~/.server/schemas/notifications';
import { type UpdateUser, updateUserSchema } from '~/.server/schemas/users';
import { clearUserSession, userIdFromSession } from '~/.server/services/session.service';
import { ValidityStatus } from '~/common/constants';
// import { findNotifications } from '~/.server/services/users/notifications.service';
import {
  CONTAINS_HANGUL_JAMO_REGEX,
  START_LETTER_REGEX,
  USER_NAME_REGEX,
} from '~/common/regex';

export const logout = async ({ request }: LoaderFunctionArgs) => {
  try {
    const setCookie = await clearUserSession(request);
    return redirectDocument('/', { headers: { 'Set-Cookie': setCookie } });
  } catch (error) {
    return handleServerError(error);
  }
};

export const avatarList = async ({ request }: LoaderFunctionArgs) => {
  try {
    const userId = await userIdFromSession(request);
    if (!userId) {
      throw new UnauthorizedException();
    }
    return prisma.avatar.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
    });
  } catch (error) {
    return handleServerError(error);
  }
};

export const userAction = async ({ request }: ActionFunctionArgs) => {
  try {
    const userId = await userIdFromSession(request);
    if (!userId) {
      throw new UnauthorizedException();
    }
    switch (request.method) {
      case 'PUT': {
        let { avatarId, displayName, bio } = await validateJsonData<UpdateUser>(
          request,
          updateUserSchema,
        );
        displayName = displayName?.trim();
        bio = bio?.trim();
        if (displayName) {
          if (!START_LETTER_REGEX.test(displayName)) {
            throw new InvalidException(ValidityStatus.START_WITH_LETTER, 'displayName');
          }
          if (CONTAINS_HANGUL_JAMO_REGEX.test(displayName)) {
            throw new InvalidException(
              ValidityStatus.MUST_NOT_CONTAIN_HANGUL_JAMO,
              'displayName',
            );
          }
          if (USER_NAME_REGEX.test(displayName) === false) {
            throw new InvalidException(ValidityStatus.PATTERN_MISMATCH, 'displayName');
          }
        }
        await prisma.$transaction(async (tx) => {
          await tx.user.update({
            where: { id: userId },
            data: {
              ...(avatarId === null && { currentAvatarId: null }),
              ...(avatarId !== null && { currentAvatarId: avatarId }),
              ...(displayName !== undefined && { displayName }),
              ...(bio !== undefined && { bio }),
            },
          });
        });
        const user = await prisma.user.findUnique({
          where: { id: userId },
          include: { currentAvatar: true },
        });
        return { user };
      }

      default: {
        throw new MethodNotAllowedException();
      }
    }
  } catch (error) {
    return handleServerError(error);
  }
};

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
