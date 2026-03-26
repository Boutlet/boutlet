import type { ActionFunctionArgs } from 'react-router';

import { handleServerError } from '~/.server/lib/utils';

export const commentReactionsAction = async ({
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
    //     const { reactionKind } = await validateFormData<AddReactionSchema>(
    //       request,
    //       addReactionSchema,
    //     );
    //     return addCommentReaction({ userId, socialId: id, commentId, reactionKind });
    //   }
    //   case 'DELETE': {
    //     const { reactionKind } = await validateFormData<AddReactionSchema>(
    //       request,
    //       addReactionSchema,
    //     );
    //     return removeCommentReaction({ userId, socialId: id, commentId, reactionKind });
    //   }
    //   default: {
    //     throw new MethodNotAllowedException();
    //   }
    // }
  } catch (error) {
    return handleServerError(error);
  }
};
