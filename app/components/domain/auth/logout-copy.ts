import { uiLanguage } from '~/lib/i18n/translate';
import en from '~/locales/en/auth/logout.json';
import ko from '~/locales/ko/auth/logout.json';

export const logoutCopy = (language: string) => (uiLanguage(language) === 'en' ? en : ko);
