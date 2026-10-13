import { useMemo, useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const clientTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const serverTimeZone = () => 'UTC';

/** Preserve the selected UI language while adopting its browser region preferences. */
export function clientDateLocale(
  language: string,
  browserLocales: readonly string[],
): string {
  const selected = new Intl.Locale(language);
  if (selected.region) return selected.toString();
  for (const candidate of browserLocales) {
    try {
      const locale = new Intl.Locale(candidate);
      if (locale.language === selected.language) return locale.toString();
    } catch {
      // A malformed browser preference does not override the selected language.
    }
  }
  return selected.toString();
}

export function formatClientDateTime(
  value: string,
  locale: string,
  timeZone: string,
): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(value));
}

/** Stable server hydration, then the browser's locale and local zone. */
export function useClientDateTime(language: string) {
  const locale = useSyncExternalStore(
    subscribe,
    () => clientDateLocale(language, navigator.languages),
    () => language,
  );
  const timeZone = useSyncExternalStore(subscribe, clientTimeZone, serverTimeZone);
  return useMemo(
    () => ({
      timeZone,
      format: (value: string) => formatClientDateTime(value, locale, timeZone),
    }),
    [locale, timeZone],
  );
}
