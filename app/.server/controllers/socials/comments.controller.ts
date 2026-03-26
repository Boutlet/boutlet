import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';

// import {
//   InvalidException,
//   MethodNotAllowedException,
//   UnauthorizedException,
// } from '~/.server/lib/exceptions';
import {
  handleServerError,
  // validateFormData,
  // validateSearchParams,
} from '~/.server/lib/utils';
// import {
//   type CommentSocialSchema,
//   commentSocialSchema,
//   type FindCommentSchema,
//   findCommentsSchema,
// } from '~/.server/schemas/comment';
// import { userIdFromSession } from '~/.server/services/session.service';
// import {
//   addComment,
//   removeComment,
// } from '~/.server/services/socials/comment-manage.service';
// import { findCommentList } from '~/.server/services/socials/comments.service';

export const commentsListLoader = async ({
  params: __,
  request: _,
}: LoaderFunctionArgs) => {
  try {
    // const { id } = params;
    // if (!id) throw new InvalidException('Social ID is required');
    // const { limit, offset } = validateSearchParams<FindCommentSchema>(
    //   request,
    //   findCommentsSchema,
    // );
    // return findCommentList({ socialId: id, limit, offset });
  } catch (error) {
    return handleServerError(error);
  }
};

export const commentsListAction = async ({
  params: __,
  request: _,
}: ActionFunctionArgs) => {
  try {
    // const { id } = params;
    // if (!id) throw new InvalidException('Social ID is required');
    // const userId = await userIdFromSession(request);
    // if (!userId) throw new UnauthorizedException();
    // switch (request.method) {
    //   case 'POST': {
    //     let { content } = await validateFormData<CommentSocialSchema>(
    //       request,
    //       commentSocialSchema,
    //     );
    //     content = content.trim();
    //     return addComment({ userId, socialId: id, content });
    //   }
    //   default: {
    //     throw new MethodNotAllowedException();
    //   }
    // }
  } catch (error) {
    return handleServerError(error);
  }
};

export const commentAction = async ({ params: __, request: _ }: ActionFunctionArgs) => {
  try {
    // const { id, commentId } = params;
    // if (!id) throw new InvalidException('Social ID is required');
    // if (!commentId) throw new InvalidException('Comment ID is required');
    // const userId = await userIdFromSession(request);
    // if (!userId) throw new UnauthorizedException();
    // switch (request.method) {
    //   case 'DELETE': {
    //     return removeComment({ userId, socialId: id, commentId });
    //   }
    //   default: {
    //     throw new MethodNotAllowedException();
    //   }
    // }
  } catch (error) {
    return handleServerError(error);
  }
};
