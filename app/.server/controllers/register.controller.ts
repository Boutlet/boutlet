import { type ActionFunctionArgs, type LoaderFunctionArgs, redirect } from 'react-router';

import { NO_CONSECUTIVE_UNDERSCORES, START_WITH_EN_LETTER } from '~/common/regex';
import privacyEn from '~/docs/privacy.en.md?raw';
import privacyJa from '~/docs/privacy.ja.md?raw';
import privacyKo from '~/docs/privacy.ko.md?raw';
import termsEn from '~/docs/terms.en.md?raw';
import termsJa from '~/docs/terms.ja.md?raw';
import termsKo from '~/docs/terms.ko.md?raw';

import prisma from '../db/prisma/prisma';
import { ForbiddenException } from '../lib/exceptions';
import { localize } from '../lib/localization';
import { getRedisJson, RedisDB } from '../lib/redis';
import { validateSearchParams } from '../lib/utils';
import type { RegisterJson } from '../locales/types';
import { type CheckHandleLoader, checkHandleLoaderSchema } from '../schemas/register';
import { getVisitor } from '../services/visitor/visitor.service';

export const registerLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize<RegisterJson>(request, 'register');
  const visitor = await getVisitor(request);
  if (!visitor) {
    throw new ForbiddenException('No visitor found');
  }
  const registerKey = `register:${visitor.id}`;
  const registerInfo = await getRedisJson<{
    oauth: 'naver' | 'google';
    email: string;
    profile: {
      email: string;
      avatarImage?: string;
    };
  }>(registerKey, RedisDB.SESSION);
  if (!registerInfo) {
    return redirect('/');
  }

  return { t, registerInfo, privacyKo, privacyEn, privacyJa, termsKo, termsEn, termsJa };
};

export const checkHandleLoader = async ({ request }: LoaderFunctionArgs) => {
  let { handle } = validateSearchParams<CheckHandleLoader>(
    request,
    checkHandleLoaderSchema,
  );
  handle = handle.toLowerCase();
  const visitor = await getVisitor(request);
  if (!visitor) {
    throw new ForbiddenException('No visitor found');
  }
  // 추가 유효성 검사
  if (!START_WITH_EN_LETTER.test(handle)) {
    return { message: 'must start with a letter', path: 'handle' };
  }
  if (NO_CONSECUTIVE_UNDERSCORES.test(handle)) {
    return {
      message: 'must not contain consecutive underscores',
      path: 'handle',
    };
  }
  const exists = await prisma.user.count({
    where: { handle },
  });
  return { available: exists === 0 };
};

export const registerAction = async ({ request }: ActionFunctionArgs) => {
  const visitor = await getVisitor(request);
  if (!visitor) {
    throw new ForbiddenException('No visitor found');
  }
};
