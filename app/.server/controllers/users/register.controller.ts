import { type ActionFunctionArgs, type LoaderFunctionArgs, redirect } from 'react-router';

import { prisma } from '~/.server/db/prisma/prisma';
import { ForbiddenException } from '~/.server/lib/exceptions';
import { localize } from '~/.server/lib/localization';
import { delRedis, getRedisJson, RedisDB } from '~/.server/lib/redis';
import {
  handleServerError,
  validateJsonData,
  validateSearchParams,
} from '~/.server/lib/utils';
import type { RegisterJson } from '~/.server/locales/types';
import {
  type CheckHandleLoader,
  checkHandleLoaderSchema,
  type RegisterAction,
  registerActionSchema,
} from '~/.server/schemas/register';
import { userSession } from '~/.server/services/session.service';
import { registerUser } from '~/.server/services/users/user-register.service';
import { getVisitor } from '~/.server/services/visitor/visitor.service';
import {
  CONTAINS_HANGUL_JAMO_REGEX,
  NO_CONSECUTIVE_UNDERSCORES,
  START_LETTER_REGEX,
  START_WITH_EN_LETTER,
  USER_HANDLE_REGEX,
  USER_NAME_REGEX,
} from '~/common/regex';
import privacyEn from '~/docs/privacy.en.md?raw';
import privacyJa from '~/docs/privacy.ja.md?raw';
import privacyKo from '~/docs/privacy.ko.md?raw';
import termsEn from '~/docs/terms.en.md?raw';
import termsJa from '~/docs/terms.ja.md?raw';
import termsKo from '~/docs/terms.ko.md?raw';

import { INVALID_HANDLES } from './invalids';

export interface RegisterInfo {
  oauth: 'naver' | 'google';
  email: string;
  profile: {
    email: string;
    avatarImage?: string;
  };
  finalRedirect?: string;
}

export const registerLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize<RegisterJson>(request, 'register');
  const visitor = await getVisitor(request);
  if (!visitor) {
    throw new ForbiddenException('No visitor found');
  }
  const registerKey = `register:${visitor.id}`;
  const registerInfo = await getRedisJson<RegisterInfo>(registerKey, RedisDB.SESSION);
  if (!registerInfo) {
    return redirect('/');
  }

  return { t, registerInfo, termsKo, termsEn, termsJa, privacyKo, privacyEn, privacyJa };
};

export const checkHandleLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
    const visitor = await getVisitor(request);
    if (!visitor) {
      throw new ForbiddenException('No visitor found');
    }
    let { handle } = validateSearchParams<CheckHandleLoader>(
      request,
      checkHandleLoaderSchema,
    );
    handle = handle.toLowerCase();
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
    const exists = await prisma().user.count({
      where: { handle },
    });
    return { available: exists === 0 };
  } catch (error) {
    return handleServerError(error);
  }
};

export const registerAction = async ({ request }: ActionFunctionArgs) => {
  try {
    const visitor = await getVisitor(request);
    if (!visitor) {
      throw new ForbiddenException('No visitor found');
    }
    let { name, handle, agreeTermsAndPrivacy } = await validateJsonData<RegisterAction>(
      request,
      registerActionSchema,
    );
    name = name.trim();
    handle = handle.trim().toLowerCase();
    // 추가 유효성 검사
    if (!START_LETTER_REGEX.test(name)) {
      return { message: 'must start with a letter', path: 'name' };
    }
    if (CONTAINS_HANGUL_JAMO_REGEX.test(name)) {
      return { message: 'must not contain Hangul Jamo characters', path: 'name' };
    }
    if (USER_NAME_REGEX.test(name) === false) {
      return { message: 'must match the required pattern', path: 'name' };
    }
    if (!START_WITH_EN_LETTER.test(handle)) {
      return { message: 'must start with a letter', path: 'handle' };
    }
    if (NO_CONSECUTIVE_UNDERSCORES.test(handle)) {
      return {
        message: 'must not contain consecutive underscores',
        path: 'handle',
      };
    }
    if (USER_HANDLE_REGEX.test(handle) === false) {
      return { message: 'must match the required pattern', path: 'handle' };
    }
    if (INVALID_HANDLES.includes(handle)) {
      return { message: 'this handle is not allowed', path: 'handle' };
    }
    if (!agreeTermsAndPrivacy) {
      return {
        message: 'must agree to terms and privacy policy',
        path: 'agreeTermsAndPrivacy',
      };
    }
    const registerKey = `register:${visitor.id}`;
    const registerInfo = await getRedisJson<RegisterInfo>(registerKey, RedisDB.SESSION);
    if (!registerInfo) {
      throw new ForbiddenException('No register info found');
    }

    // 회원가입 처리
    const user = await registerUser({
      visitorId: visitor.id,
      name,
      handle,
      registerInfo: registerInfo!,
    });
    await delRedis(registerKey, RedisDB.SESSION);

    // 로그인 세션 생성
    const session = await userSession(request);
    await session.setUser({ id: user.id, visitorId: visitor.id });
    const sessionCookie = session.commitUser();
    return redirect(registerInfo?.finalRedirect || '/', {
      headers: {
        'Set-Cookie': sessionCookie,
      },
    });
  } catch (error) {
    return handleServerError(error);
  }
};
