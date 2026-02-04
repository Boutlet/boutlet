import type { ActionFunctionArgs } from 'react-router';

import {
  InvalidException,
  MethodNotAllowedException,
  UnauthorizedException,
} from '~/.server/lib/exceptions';
import { handleServerError, validateFormData } from '~/.server/lib/utils';
import {
  type AddCommentFlagSchema,
  addCommentFlagSchema,
} from '~/.server/schemas/comment';
import { userIdFromSession } from '~/.server/services/session.service';
import { createCommentFlag } from '~/.server/services/socials/comment-flags.service';

export const commentFlagsAction = async ({ params, request }: ActionFunctionArgs) => {
  try {
    const { id, commentId } = params;
    if (!id) throw new InvalidException('Social ID is required');
    if (!commentId) throw new InvalidException('Comment ID is required');
    const userId = await userIdFromSession(request);
    if (!userId) throw new UnauthorizedException();

    switch (request.method) {
      case 'POST': {
        let { reason } = await validateFormData<AddCommentFlagSchema>(
          request,
          addCommentFlagSchema,
        );
        reason = reason?.trim();
        return createCommentFlag({
          userId,
          socialId: id,
          commentId,
          ...(reason && { reason }),
        });
      }

      default: {
        throw new MethodNotAllowedException();
      }
    }
  } catch (error) {
    return handleServerError(error);
  }
};
