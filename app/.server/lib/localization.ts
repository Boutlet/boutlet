import { createLocaleLoader, type LocaleDictionary } from './locale-loader';

// Each language/namespace entry assembles its JSON fragments into one bundle.
const localeModules = import.meta.glob<LocaleDictionary>('../locales/*/*/index.ts', {
  import: 'default',
});

// Low-level API for callers with an explicit language. Route handlers use
// getRequestContext(context).localize(...) to reuse the request's language.
export const loadLocale = createLocaleLoader(localeModules);
