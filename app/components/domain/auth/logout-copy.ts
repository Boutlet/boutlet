import { uiLanguage } from '~/lib/i18n/translate';
import en from '~/locales/en/auth/logout.json';
import ja from '~/locales/ja/auth/logout.json';
import ko from '~/locales/ko/auth/logout.json';

const copies = { en, ja, ko } as const;

export const logoutCopy = (language: string) => copies[uiLanguage(language)];
