import { resolveAcceptLanguage } from 'resolve-accept-language';

import { DEFAULT_LANGUAGE, Language, LANGUAGES } from '~/common/config';

import type { CommonJson, ErrorJson } from '../locales/types';
import { languageCookie } from '../services/cookie.service';

// * language 코드
export const getAcceptLanguage = (request: Request) => {
  const acceptLanguage = request.headers.get('accept-language');
  if (!acceptLanguage) {
    return Language.KO; // 언어 없는 경우 (봇인 경우) 한국어 기본 값
  }
  return (
    resolveAcceptLanguage(
      request.headers.get('accept-language'),
      LANGUAGES,
      DEFAULT_LANGUAGE,
    ) as unknown as string
  )?.split('-')[0] as Language;
};

// * 현지화 번역 언어셋
export const localize: <T>(
  request: Request,
  namespace?: string,
) => Promise<CommonJson & T> = async (request, namespace = 'common') => {
  const { language } = await languageCookie(request);
  const commonTranslations = await import(`../locales/${language}/common.json`);
  if (namespace === 'common') {
    return commonTranslations.default;
  }
  const pageTranslations = await import(`../locales/${language}/${namespace}.json`);
  return { ...commonTranslations.default, ...pageTranslations.default };
};

// * 현지화 번역 에러 메세지
export const localizedError = async (request: Request) => {
  return await localize<ErrorJson>(request, 'error');
};
