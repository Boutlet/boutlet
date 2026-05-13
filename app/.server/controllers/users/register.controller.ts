import { type LoaderFunctionArgs, redirect } from 'react-router';

import { getRedisJson, RedisDB } from '~/.server/db/redis/redis';
import { localize } from '~/.server/lib/localization';
import { visitorSession } from '~/.server/services/cookies/visitor-session.service';
import privacyEn from '~/docs/privacy.en.md?raw';
import privacyJa from '~/docs/privacy.ja.md?raw';
import privacyKo from '~/docs/privacy.ko.md?raw';
import termsEn from '~/docs/terms.en.md?raw';
import termsJa from '~/docs/terms.ja.md?raw';
import termsKo from '~/docs/terms.ko.md?raw';

export interface RegisterInfo {
  oauth: 'naver' | 'google';
  identifier: string;
  email: string;
  profile: {
    email: string;
    avatarImage?: string;
  };
  finalRedirect?: string;
}

export const registerLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize(request, 'register');
  const { getSession } = await visitorSession(request);
  const session = getSession();
  const registerKey = `register:${session.id}`;
  const registerInfo = await getRedisJson<RegisterInfo>(registerKey, RedisDB.SESSION);
  if (!registerInfo) {
    return redirect('/');
  }

  return { t, registerInfo, termsKo, termsEn, termsJa, privacyKo, privacyEn, privacyJa };
};
