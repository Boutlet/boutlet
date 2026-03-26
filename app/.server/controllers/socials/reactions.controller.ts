import type { ActionFunctionArgs } from 'react-router';

import { handleServerError } from '~/.server/lib/utils';

export const reactionsAction = async ({ params: __, request: _ }: ActionFunctionArgs) => {
  try {
    // const { id } = params;
    // if (!id) throw new InvalidException('Social ID is required');
    // const userId = await userIdFromSession(request);
    // if (!userId) throw new UnauthorizedException();
    // switch (request.method) {
    //   case 'POST': {
    //     const { reactionKind } = await validateFormData<AddReactionSchema>(
    //       request,
    //       addReactionSchema,
    //     );
    //     return addReaction({ userId, socialId: id, reactionKind });
    //   }
    //   case 'DELETE': {
    //     const { reactionKind } = await validateFormData<AddReactionSchema>(
    //       request,
    //       addReactionSchema,
    //     );
    //     return removeReaction({ userId, socialId: id, reactionKind });
    //   }
    //   default: {
    //     throw new MethodNotAllowedException();
    //   }
    // }
  } catch (error) {
    return handleServerError(error);
  }
};
