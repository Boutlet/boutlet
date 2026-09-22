import { uiLanguage } from '~/lib/i18n/translate';
import en from '~/locales/en/auth/login.json';
import ja from '~/locales/ja/auth/login.json';
import ko from '~/locales/ko/auth/login.json';

const copies = { en, ja, ko } as const;

export const loginCopy = (language: string) => copies[uiLanguage(language)];
export type LoginCopy = typeof en;
