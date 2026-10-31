import { useRef } from 'react';
import { useLocation, useNavigate, useRouteLoaderData } from 'react-router';

import { LANGUAGES } from '~/common/config';
import {
  getLanguageTargetPath,
  type LanguageNavigationOptions,
} from '~/lib/i18n/language-target';
import { getHomePathLanguage } from '~/lib/i18n/site-path';
import type { loader } from '~/root';
import type { action } from '~/routes/apis/language';

import useEasyFetcher from './use-easy-fetcher';

export const isLanguage = (language: string) =>
  LANGUAGES.map((lang) => lang.split('-')[0]).includes(language);

export const useLanguage = (options: LanguageNavigationOptions = {}) => {
  const { lang } = useRouteLoaderData<typeof loader>('root');
  const location = useLocation();
  const navigate = useNavigate();
  const pendingPath = useRef<string | null>(null);
  const getLanguageHref = (language: string) =>
    getLanguageTargetPath(
      `${location.pathname}${location.search}${location.hash}`,
      language,
      options,
    );
  const { fetcher, isLoading } = useEasyFetcher<typeof action>((data) => {
    if (!data || !('language' in data) || !pendingPath.current) return;
    const path = pendingPath.current;
    pendingPath.current = null;
    // The action revalidates current UI data; navigate only after the cookie is saved.
    // On post detail pages a settings change keeps the selected content URL intact.
    if (path !== `${location.pathname}${location.search}${location.hash}`)
      void navigate(path);
  });
  const setLanguage = (language: string) => {
    if (!isLanguage(language)) return;
    pendingPath.current = getLanguageHref(language);
    fetcher.submit(
      { language },
      {
        method: 'post',
        action: '/api/language',
        // Navigate to the selected home after saving, without revalidating the
        // old localized home and overwriting the newly selected preference.
        ...(location.pathname === '/' || getHomePathLanguage(location.pathname) !== null
          ? { defaultShouldRevalidate: false }
          : {}),
      },
    );
  };
  return [lang, setLanguage, isLoading, getLanguageHref] as const;
};
