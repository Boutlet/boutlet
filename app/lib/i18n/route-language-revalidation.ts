import { getHomePathLanguage, getUiRouteLanguage } from './site-path';

/** Root language data must follow navigation between reused localized modules. */
export function shouldRevalidateRouteLanguage(
  currentUrl: URL,
  nextUrl: URL,
  defaultShouldRevalidate: boolean,
) {
  return (
    // Cached home client loaders may skip the server; root must save its cookie.
    (getHomePathLanguage(nextUrl.pathname) !== null &&
      currentUrl.pathname !== nextUrl.pathname) ||
    getUiRouteLanguage(currentUrl.pathname) !== getUiRouteLanguage(nextUrl.pathname) ||
    defaultShouldRevalidate
  );
}
