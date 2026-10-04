import { createContext, type ReactNode, useContext, useMemo } from 'react';

import { createUiTranslator } from './translate';

const UiLanguageContext = createContext('en');
export function UiLocaleProvider({
  language,
  children,
}: {
  language: string;
  children: ReactNode;
}) {
  return (
    <UiLanguageContext.Provider value={language}>{children}</UiLanguageContext.Provider>
  );
}
export const useUiLanguage = () => useContext(UiLanguageContext);
export function useUiTranslation() {
  const language = useUiLanguage();
  return useMemo(() => createUiTranslator(language), [language]);
}
