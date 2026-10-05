import { useRef } from 'react';
import { useLocation, useMatches, useNavigate, useRouteLoaderData } from 'react-router';

import { LANGUAGES } from '~/common/config';
import { getLanguageTargetPath, getPostLanguageTarget } from '~/lib/i18n/language-target';
import type { loader } from '~/root';
import type { action } from '~/routes/apis/language';

import useEasyFetcher from './use-easy-fetcher';

export const isLanguage = (language: string) =>
  LANGUAGES.map((lang) => lang.split('-')[0]).includes(language);

export const useLanguage = () => {
  const { lang } = useRouteLoaderData<typeof loader>('root');
  const location = useLocation();
  const matches = useMatches();
  const navigate = useNavigate();
  const pendingPath = useRef<string | null>(null);
  const postData = matches
    .map((match) => getPostLanguageTarget(match.loaderData))
    .find(Boolean);
  const getLanguageHref = (language: string) =>
    getLanguageTargetPath(
      `${location.pathname}${location.search}${location.hash}`,
      language,
      postData?.post,
      postData?.options,
    );
  const { fetcher, isLoading } = useEasyFetcher<typeof action>((data) => {
    if (!data || !('language' in data) || !pendingPath.current) return;
    const path = pendingPath.current;
    pendingPath.current = null;
    // Complete cookie persistence before requesting the destination's SSR language.
    if (path !== `${location.pathname}${location.search}${location.hash}`)
      void navigate(path);
  });
  const setLanguage = (language: string) => {
    if (!isLanguage(language)) return;
    pendingPath.current = getLanguageHref(language);
    fetcher.submit({ language }, { method: 'post', action: '/api/language' });
  };
  return [lang, setLanguage, isLoading, getLanguageHref] as const;
};
