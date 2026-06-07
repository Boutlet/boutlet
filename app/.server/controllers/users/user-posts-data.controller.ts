import type { LoaderFunctionArgs } from 'react-router';

import { NotFoundException } from '~/.server/lib/exceptions';
import { handleServerError, validateSearchParams } from '~/.server/lib/utils';
import { type UserPostsData, userPostsDataSchema } from '~/.server/schemas/users';
import { findUserPostsDataByHandle } from '~/.server/services/users/user.service';
import { toSafeJson } from '~/lib/utils';

export const userPostsData = async ({ request }: LoaderFunctionArgs) => {
  try {
    const { handle } = validateSearchParams<UserPostsData>(request, userPostsDataSchema);
    const authorData = await findUserPostsDataByHandle(handle.replace('@', ''));
    if (!authorData) {
      throw new NotFoundException('User not found');
    }
    return { authorData: toSafeJson(authorData) };
  } catch (error) {
    return handleServerError(error);
  }
};
