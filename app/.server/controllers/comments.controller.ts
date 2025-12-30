import type { LoaderFunctionArgs } from 'react-router';

import {
  InvalidException,
  MethodNotAllowedException,
  UnauthorizedException,
} from '../lib/exceptions';
import { validateFormData, validateSearchParams } from '../lib/utils';
import {
  type CommentSocialSchema,
  commentSocialSchema,
  type FindCommentSchema,
  findCommentsSchema,
} from '../schemas/comment';
import { addComment } from '../services/comments/add-comment.service';
import { findCommentList } from '../services/comments/comment-list.service';
import { userIdFromSession } from '../services/session.service';

export const commentsLoader = async ({ params, request }: LoaderFunctionArgs) => {
  const { id } = params;
  if (!id) throw new InvalidException('Social ID is required');
  const { limit, offset } = validateSearchParams<FindCommentSchema>(
    request,
    findCommentsSchema,
  );
  return findCommentList({ socialId: id, limit, offset });
};

export const commentsAction = async ({ params, request }: LoaderFunctionArgs) => {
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

    default: {
      throw new MethodNotAllowedException();
    }
  }
};
