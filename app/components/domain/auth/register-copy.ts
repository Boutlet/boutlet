import { uiLanguage } from '~/lib/i18n/translate';
import en from '~/locales/en/auth/register.json';
import ja from '~/locales/ja/auth/register.json';
import ko from '~/locales/ko/auth/register.json';

const copies = { en, ja, ko } as const;

export const registerCopy = (language?: string) => copies[uiLanguage(language)];
export type RegisterCopy = typeof en;
