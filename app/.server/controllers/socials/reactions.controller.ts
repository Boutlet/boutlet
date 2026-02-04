import type { ActionFunctionArgs } from 'react-router';

import {
  InvalidException,
  MethodNotAllowedException,
  UnauthorizedException,
} from '~/.server/lib/exceptions';
import { handleServerError, validateFormData } from '~/.server/lib/utils';
import { type AddReactionSchema, addReactionSchema } from '~/.server/schemas/social';
import { userIdFromSession } from '~/.server/services/session.service';
import {
  addReaction,
  removeReaction,
} from '~/.server/services/socials/reactions.service';

export const reactionsAction = async ({ params, request }: ActionFunctionArgs) => {
  try {
    const { id } = params;
    if (!id) throw new InvalidException('Social ID is required');
    const userId = await userIdFromSession(request);
    if (!userId) throw new UnauthorizedException();

    switch (request.method) {
      case 'POST': {
        const { reactionKind } = await validateFormData<AddReactionSchema>(
          request,
          addReactionSchema,
        );
        return addReaction({ userId, socialId: id, reactionKind });
      }

      case 'DELETE': {
        const { reactionKind } = await validateFormData<AddReactionSchema>(
          request,
          addReactionSchema,
        );
        return removeReaction({ userId, socialId: id, reactionKind });
      }

      default: {
        throw new MethodNotAllowedException();
      }
    }
  } catch (error) {
    return handleServerError(error);
  }
};
