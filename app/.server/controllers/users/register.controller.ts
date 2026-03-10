import { type ActionFunctionArgs, type LoaderFunctionArgs, redirect } from 'react-router';

import { prisma } from '~/.server/db/prisma/prisma';
import { ForbiddenException, InvalidException } from '~/.server/lib/exceptions';
import { localize } from '~/.server/lib/localization';
import { delRedis, getRedisJson, RedisDB } from '~/.server/lib/redis';
import {
  handleServerError,
  validateJsonData,
  validateSearchParams,
} from '~/.server/lib/utils';
import {
  type CheckHandleLoader,
  checkHandleLoaderSchema,
  type RegisterAction,
  registerActionSchema,
} from '~/.server/schemas/register';
import { userSession } from '~/.server/services/session.service';
import { registerUser } from '~/.server/services/users/user-register.service';
import { getVisitorSession } from '~/.server/services/visitor/visitor-session.service';
import { ValidityStatus } from '~/common/constants';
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
  const visitorSession = await getVisitorSession(request);
  const registerKey = `register:${visitorSession.id}`;
  const registerInfo = await getRedisJson<RegisterInfo>(registerKey, RedisDB.SESSION);
  if (!registerInfo) {
    return redirect('/');
  }

  return { t, registerInfo, termsKo, termsEn, termsJa, privacyKo, privacyEn, privacyJa };
};

export const checkHandleLoader = async ({ request }: LoaderFunctionArgs) => {
  try {
    await getVisitorSession(request);
    let { handle } = validateSearchParams<CheckHandleLoader>(
      request,
      checkHandleLoaderSchema,
    );
    handle = handle.toLowerCase();
    // 추가 유효성 검사
    if (!START_WITH_EN_LETTER.test(handle)) {
      throw new InvalidException(ValidityStatus.START_WITH_LETTER, 'handle');
    }
    if (NO_CONSECUTIVE_UNDERSCORES.test(handle)) {
      throw new InvalidException(
        ValidityStatus.MUST_NOT_CONTAIN_CONSECUTIVE_UNDERSCORES,
        'handle',
      );
    }
    const existingUser = await prisma.user.findUnique({
      where: { handle },
      select: { id: true },
    });
    return { available: !existingUser };
  } catch (error) {
    return handleServerError(error);
  }
};

export const registerAction = async ({ request }: ActionFunctionArgs) => {
  try {
    const visitorSession = await getVisitorSession(request);
    let { name, handle, agreeTermsAndPrivacy } = await validateJsonData<RegisterAction>(
      request,
      registerActionSchema,
    );
    name = name.trim();
    handle = handle.trim().toLowerCase();
    // 추가 유효성 검사
    if (!START_LETTER_REGEX.test(name)) {
      throw new InvalidException('must start with a letter', 'name');
    }
    if (CONTAINS_HANGUL_JAMO_REGEX.test(name)) {
      throw new InvalidException('must not contain Hangul Jamo characters', 'name');
    }
    if (USER_NAME_REGEX.test(name) === false) {
      throw new InvalidException('must match the required pattern', 'name');
    }
    if (!START_WITH_EN_LETTER.test(handle)) {
      throw new InvalidException('must start with a letter', 'handle');
    }
    if (NO_CONSECUTIVE_UNDERSCORES.test(handle)) {
      throw new InvalidException('must not contain consecutive underscores', 'handle');
    }
    if (USER_HANDLE_REGEX.test(handle) === false) {
      throw new InvalidException('must match the required pattern', 'handle');
    }
    if (INVALID_HANDLES.includes(handle)) {
      throw new InvalidException('this handle is not allowed', 'handle');
    }
    if (!agreeTermsAndPrivacy) {
      throw new InvalidException(
        'must agree to terms and privacy policy',
        'agreeTermsAndPrivacy',
      );
    }
    const registerKey = `register:${visitorSession.id}`;
    const registerInfo = await getRedisJson<RegisterInfo>(registerKey, RedisDB.SESSION);
    if (!registerInfo) {
      throw new ForbiddenException('No register info found');
    }

    // 회원가입 처리
    const user = await registerUser({
      displayName: name,
      handle,
      registerInfo,
    });
    await delRedis(registerKey, RedisDB.SESSION);

    // VisitorSession에 userId 연결
    await prisma.visitorSession.update({
      where: { id: visitorSession.id },
      data: { userId: user.id },
    });

    // 로그인 세션 생성
    const { setSession, commitSession } = await userSession(request);
    await setSession({ id: user.id });
    const headers = new Headers();
    const sessionCookie = commitSession();
    if (sessionCookie) headers.append('Set-Cookie', sessionCookie);
    return redirect(registerInfo?.finalRedirect || '/', { headers });
  } catch (error) {
    return handleServerError(error);
  }
};
