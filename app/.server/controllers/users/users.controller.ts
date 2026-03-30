import type { LoaderFunctionArgs } from 'react-router';

import { UnauthorizedException } from '~/.server/lib/exceptions';
import { handleServerError, validateSearchParams } from '~/.server/lib/utils';
import { type FindUsersList, findUsersListSchema } from '~/.server/schemas/users';
import { userIdFromSession } from '~/.server/services/cookies/user-session.service';
import { findUsers } from '~/.server/services/users/users-list.service';

export const usersList = async ({ request }: LoaderFunctionArgs) => {
  try {
    const userId = await userIdFromSession(request);
    if (!userId) {
      throw new UnauthorizedException();
    }
    const { handle, name, limit, offset } = validateSearchParams<FindUsersList>(
      request,
      findUsersListSchema,
    );
    return findUsers({ handle, name, limit, offset });
  } catch (error) {
    return handleServerError(error);
  }
};
