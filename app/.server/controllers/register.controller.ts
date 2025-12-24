import { type LoaderFunctionArgs, redirect } from 'react-router';

import { ForbiddenException } from '../lib/exceptions';
import { localize } from '../lib/localization';
import { getRedisJson, RedisDB } from '../lib/redis';
import type { RegisterJson } from '../locales/types';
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

  return { t, registerInfo };
};
