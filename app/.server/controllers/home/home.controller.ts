import { data, type LoaderFunctionArgs } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { languageCookie } from '~/.server/services/cookies/cookie.service';
import type { Language } from '~/common/config';
import { getHomeUrlLocale } from '~/lib/seo/home-meta';
import { normalizePostI18nLocale } from '~/routes/layouts/components/post/renderer/utils/post-document-i18n';

export const homePageLoader = async ({ request }: LoaderFunctionArgs) => {
  const urlLocale = getHomeUrlLocale(new URL(request.url).pathname);
  const [{ language, setLanguage }, t] = await Promise.all([
    languageCookie(request),
    localize(request, 'home', urlLocale),
  ]);

  const payload = { t, urlLocale };

  // /en|/ko|/ja 접속 시 language 쿠키 동기화
  if (urlLocale && urlLocale !== language) {
    return data(payload, {
      headers: { 'Set-Cookie': setLanguage(urlLocale as Language) },
    });
  }

  return payload;
};

export const postPageLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const { langOrSlug } = params;
  const urlLocale = normalizePostI18nLocale(langOrSlug ?? '');
  const t = await localize(request, 'channel', urlLocale);
  return { t };
};

export const notificationsPageLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize(request, 'notifications');
  return { t };
};

export const composePageLoader = async ({ request }: LoaderFunctionArgs) => {
  const t = await localize(request, 'compose');
  return { t };
};
