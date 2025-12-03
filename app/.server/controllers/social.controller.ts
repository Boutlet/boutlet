import type { LoaderFunctionArgs } from 'react-router';

import { InvalidException, NotFoundException } from '../lib/exceptions';
import { validateSearchParams } from '../lib/utils';
import { type SocialsLoaderSchema, socialsLoaderSchema } from '../schemas/social';
import {
  findSocialById,
  searchNews,
  searchSocials,
} from '../services/socials/socials.service';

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
