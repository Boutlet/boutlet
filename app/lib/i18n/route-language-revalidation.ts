import { getUiRouteLanguage } from './site-path';

/** Root language data must follow navigation between reused localized modules. */
export function shouldRevalidateRouteLanguage(
  currentUrl: URL,
  nextUrl: URL,
  defaultShouldRevalidate: boolean,
) {
  return (
    getUiRouteLanguage(currentUrl.pathname) !== getUiRouteLanguage(nextUrl.pathname) ||
    defaultShouldRevalidate
  );
}
