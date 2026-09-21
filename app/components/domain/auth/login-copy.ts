import { uiLanguage } from '~/lib/i18n/translate';
import en from '~/locales/en/auth/login.json';
import ko from '~/locales/ko/auth/login.json';

export const loginCopy = (language: string) => (uiLanguage(language) === 'en' ? en : ko);
export type LoginCopy = typeof en;
