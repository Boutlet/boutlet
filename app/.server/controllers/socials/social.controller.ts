import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';

import {
  InvalidException,
  MethodNotAllowedException,
  NotFoundException,
  UnauthorizedException,
} from '~/.server/lib/exceptions';
import { validateJsonData, validateSearchParams } from '~/.server/lib/utils';
import {
  type SocialCreateSchema,
  socialCreateSchema,
  type SocialSaveSchema,
  socialSaveSchema,
  type SocialsByIdsLoaderSchema,
  socialsByIdsLoaderSchema,
  type SocialsLoaderSchema,
  socialsLoaderSchema,
} from '~/.server/schemas/social';
import { userIdFromSession } from '~/.server/services/session.service';
import {
  createSocial,
  removeSocialDraft,
  saveSocialDraft,
} from '~/.server/services/socials/social-manage.service';
import {
  findSocialById,
  searchNews,
  searchNewsByIds,
  searchSocials,
} from '~/.server/services/socials/socials.service';

const DEFAULT_LIMIT = 20;

export const socialListLoader = async ({ request }: LoaderFunctionArgs) => {
  const { cursor, orderBy, limit, keyword, types, lang, symbols, from, to } =
    validateSearchParams<SocialsLoaderSchema>(request, socialsLoaderSchema);
  return searchSocials({
    cursor,
    orderBy,
    limit: limit || DEFAULT_LIMIT,
    keyword,
    types,
    lang,
    symbols,
    ...(from && { from: Number(from) }),
    ...(to && { to: Number(to) }),
  });
};

export const newsListLoader = async ({ request }: LoaderFunctionArgs) => {
  const { cursor, orderBy, limit, keyword, types, lang, symbols, urgency, categories } =
    validateSearchParams<SocialsLoaderSchema>(request, socialsLoaderSchema);
  return searchNews({
    cursor,
    orderBy,
    limit: limit || DEFAULT_LIMIT,
    keyword,
    types,
    lang,
    symbols,
    urgency,
    categories,
  });
};

export const newsListByIdsLoader = async ({ request }: LoaderFunctionArgs) => {
  const { ids, orderBy } = validateSearchParams<SocialsByIdsLoaderSchema>(
    request,
    socialsByIdsLoaderSchema,
  );
  return searchNewsByIds(ids, orderBy);
};

export const socialLoader = async ({ params }: LoaderFunctionArgs) => {
  const { id } = params;
  if (!id) throw new InvalidException('Social ID is required');
  const result = await findSocialById(id);
  if (!result) throw new NotFoundException('Social not found');
  return result;
};

export const newsLoader = async ({ params }: LoaderFunctionArgs) => {
  const { id } = params;
  if (!id) throw new InvalidException('Social ID is required');
  const result = await findSocialById(id);
  if (!result) throw new NotFoundException('Social not found');
  return result;
};

export const socialCreate = async ({ request }: ActionFunctionArgs) => {
  const userId = await userIdFromSession(request);
  if (!userId) {
    throw new UnauthorizedException();
  }
  const { structure, lang } = await validateJsonData<SocialCreateSchema>(
    request,
    socialCreateSchema,
  );
  return createSocial({ userId, structure: structure as any, lang });
};

export const socialDraftCreate = async ({ request }: ActionFunctionArgs) => {
  const userId = await userIdFromSession(request);
  if (!userId) {
    throw new UnauthorizedException();
  }
  switch (request.method) {
    case 'POST': {
      const { structure, lang } = await validateJsonData<SocialSaveSchema>(
        request,
        socialSaveSchema,
      );
      return saveSocialDraft({ userId, structure: structure as any, lang });
    }

    default: {
      throw new MethodNotAllowedException();
    }
  }
};

export const socialDraftAction = async ({ request, params }: ActionFunctionArgs) => {
  const userId = await userIdFromSession(request);
  if (!userId) {
    throw new UnauthorizedException();
  }
  switch (request.method) {
    case 'PUT': {
      const socialId = params.id;
      const { structure, lang } = await validateJsonData<SocialSaveSchema>(
        request,
        socialSaveSchema,
      );
      return saveSocialDraft({ userId, structure: structure as any, lang, socialId });
    }

    case 'DELETE': {
      const socialId = params.id;
      if (!socialId) {
        throw new InvalidException('Social ID is required');
      }
      return removeSocialDraft(socialId, userId);
    }

    default: {
      throw new MethodNotAllowedException();
    }
  }
};
