import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';

import {
  InvalidException,
  MethodNotAllowedException,
  UnauthorizedException,
} from '~/.server/lib/exceptions';
import { validateFormData, validateSearchParams } from '~/.server/lib/utils';
import {
  type CommentSocialSchema,
  commentSocialSchema,
  type FindCommentSchema,
  findCommentsSchema,
  type RemoveCommentSchema,
  removeCommentSchema,
} from '~/.server/schemas/comment';
import { userIdFromSession } from '~/.server/services/session.service';
import { findCommentList } from '~/.server/services/socials/comments.service';
import {
  addComment,
  removeComment,
} from '~/.server/services/socials/manage-comment.service';

export const commentsLoader = async ({ params, request }: LoaderFunctionArgs) => {
  const { id } = params;
  if (!id) throw new InvalidException('Social ID is required');
  const { limit, offset } = validateSearchParams<FindCommentSchema>(
    request,
    findCommentsSchema,
  );
  return findCommentList({ socialId: id, limit, offset });
};

export const commentsAction = async ({ params, request }: ActionFunctionArgs) => {
  const { id } = params;
  if (!id) throw new InvalidException('Social ID is required');
  const userId = await userIdFromSession(request);
  if (!userId) throw new UnauthorizedException();

  switch (request.method) {
    case 'POST': {
      let { content } = await validateFormData<CommentSocialSchema>(
        request,
        commentSocialSchema,
      );
      content = content.trim();
      return addComment({ userId, socialId: id, content });
    }

    case 'DELETE': {
      const { commentId } = await validateFormData<RemoveCommentSchema>(
        request,
        removeCommentSchema,
      );
      return removeComment({ userId, socialId: id, commentId });
    }

    default: {
      throw new MethodNotAllowedException();
    }
  }
};
