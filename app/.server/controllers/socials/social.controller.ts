import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';

// import {
//   InvalidException,
//   MethodNotAllowedException,
//   NotFoundException,
//   UnauthorizedException,
// } from '~/.server/lib/exceptions';
import {
  handleServerError,
  // validateJsonData,
  // validateSearchParams,
} from '~/.server/lib/utils';
// import {
//   type SocialSaveSchema,
//   socialSaveSchema,
//   type SocialsByIdsLoaderSchema,
//   socialsByIdsLoaderSchema,
//   type SocialsLoaderSchema,
//   socialsLoaderSchema,
// } from '~/.server/schemas/social';
// import { userIdFromSession } from '~/.server/services/session.service';
// import {
//   publishSocial,
//   removeSocialDraft,
// } from '~/.server/services/socials/social-manage.service';
// import { findSocialPaywallAccess } from '~/.server/services/socials/social-paywall-access.service';
// import { saveSocialDraft } from '~/.server/services/socials/social-save.service';
// import {
//   findSocialById,
//   searchNews,
//   searchNewsByIds,
//   searchSocials,
// } from '~/.server/services/socials/socials.service';

// const DEFAULT_LIMIT = 20;

export const socialListLoader = async ({ request: _ }: LoaderFunctionArgs) => {
  try {
    // const { cursor, orderBy, limit, keyword, types, lang, symbols, from, to } =
    //   validateSearchParams<SocialsLoaderSchema>(request, socialsLoaderSchema);
    // const userId = await userIdFromSession(request);
    // return searchSocials({
    //   cursor,
    //   orderBy,
    //   limit: limit || DEFAULT_LIMIT,
    //   keyword,
    //   types,
    //   lang,
    //   symbols,
    //   ...(from && { from: Number(from) }),
    //   ...(to && { to: Number(to) }),
    //   withPaywallContents: true,
    //   userId,
    // });
  } catch (error) {
    return handleServerError(error);
  }
};

export const newsListLoader = async ({ request: _ }: LoaderFunctionArgs) => {
  try {
    // const { cursor, orderBy, limit, keyword, types, lang, symbols, urgency, categories } =
    //   validateSearchParams<SocialsLoaderSchema>(request, socialsLoaderSchema);
    // return searchNews({
    //   cursor,
    //   orderBy,
    //   limit: limit || DEFAULT_LIMIT,
    //   keyword,
    //   types,
    //   lang,
    //   symbols,
    //   urgency,
    //   categories,
    // });
  } catch (error) {
    return handleServerError(error);
  }
};

export const newsListByIdsLoader = async ({ request: _ }: LoaderFunctionArgs) => {
  try {
    // const { ids, orderBy } = validateSearchParams<SocialsByIdsLoaderSchema>(
    //   request,
    //   socialsByIdsLoaderSchema,
    // );
    // return searchNewsByIds(ids, orderBy);
  } catch (error) {
    return handleServerError(error);
  }
};

export const socialLoader = async ({ request: _, params: __ }: LoaderFunctionArgs) => {
  try {
    // const { id } = params;
    // if (!id) throw new InvalidException('Social ID is required');
    // const userId = await userIdFromSession(request);
    // const result = await findSocialById({ socialDocId: id, userId });
    // if (!result) throw new NotFoundException('Social not found');
    // return result;
  } catch (error) {
    return handleServerError(error);
  }
};

export const newsLoader = async ({ params: __ }: LoaderFunctionArgs) => {
  try {
    // const { id } = params;
    // if (!id) throw new InvalidException('Social ID is required');
    // const result = await findSocialById({ socialDocId: id });
    // if (!result) throw new NotFoundException('Social not found');
    // return result;
  } catch (error) {
    return handleServerError(error);
  }
};

export const socialDraftCreate = async ({ request: _ }: ActionFunctionArgs) => {
  try {
    // const userId = await userIdFromSession(request);
    // if (!userId) {
    //   throw new UnauthorizedException();
    // }
    // switch (request.method) {
    //   case 'POST': {
    //     const { structure, paywallContents, lang } =
    //       await validateJsonData<SocialSaveSchema>(request, socialSaveSchema);
    //     return saveSocialDraft({
    //       userId,
    //       structure: structure as any,
    //       paywallContents: paywallContents as any,
    //       lang,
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

export const socialDraftAction = async ({
  request: _,
  params: __,
}: ActionFunctionArgs) => {
  try {
    // const userId = await userIdFromSession(request);
    // if (!userId) {
    //   throw new UnauthorizedException();
    // }
    // switch (request.method) {
    //   // 초안 게시 (확정)
    //   case 'POST': {
    //     const socialId = params.id;
    //     return publishSocial({ userId, socialId: socialId! });
    //   }
    //   // 초안 수정
    //   case 'PUT': {
    //     const socialId = params.id;
    //     const { structure, paywallContents, lang } =
    //       await validateJsonData<SocialSaveSchema>(request, socialSaveSchema);
    //     return saveSocialDraft({
    //       userId,
    //       structure: structure as any,
    //       paywallContents: paywallContents as any,
    //       lang,
    //       socialId,
    //     });
    //   }
    //   // 초안 삭제
    //   case 'DELETE': {
    //     const socialId = params.id;
    //     if (!socialId) {
    //       throw new InvalidException('Social ID is required');
    //     }
    //     return removeSocialDraft(socialId, userId);
    //   }
    //   default: {
    //     throw new MethodNotAllowedException();
    //   }
    // }
  } catch (error) {
    return handleServerError(error);
  }
};

export const socialPaywallAccessLoader = async ({
  request: _,
  params: __,
}: LoaderFunctionArgs) => {
  try {
    // const userId = await userIdFromSession(request);
    // if (!userId) {
    //   throw new UnauthorizedException();
    // }
    // const paywallContentId = params.paywallContentId;
    // if (!paywallContentId) {
    //   throw new InvalidException('Paywall Content ID is required');
    // }
    // return findSocialPaywallAccess(userId, paywallContentId);
  } catch (error) {
    return handleServerError(error);
  }
};
