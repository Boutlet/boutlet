import type { ActionFunctionArgs } from 'react-router';

import { handleServerError } from '~/.server/lib/utils';

export const commentFlagsAction = async ({
  params: __,
  request: _,
}: ActionFunctionArgs) => {
  try {
    // const { id, commentId } = params;
    // if (!id) throw new InvalidException('Social ID is required');
    // if (!commentId) throw new InvalidException('Comment ID is required');
    // const userId = await userIdFromSession(request);
    // if (!userId) throw new UnauthorizedException();
    // switch (request.method) {
    //   case 'POST': {
    //     let { reason } = await validateFormData<AddCommentFlagSchema>(
    //       request,
    //       addCommentFlagSchema,
    //     );
    //     reason = reason?.trim();
    //     return createCommentFlag({
    //       userId,
    //       socialId: id,
    //       commentId,
    //       ...(reason && { reason }),
    //     });
    //   }
    //   default: {
    //     throw new MethodNotAllowedException();
    //   }
    // }
  } catch (error) {
    return handleServerError(error);
  }
};
