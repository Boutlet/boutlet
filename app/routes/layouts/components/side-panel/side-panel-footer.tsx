import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';

import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { uiLanguage, useUiTranslation } from '~/lib/i18n';

const linkClassName =
  'rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

export function SidePanelFooter() {
  const ui = useUiTranslation();
  const [, setLanguage, isLanguageLoading, getLanguageHref] = useLanguage({
    destination: 'root',
  });
  const root = useRootLoaderData();
  const labels = root?.t.legal;
  if (!labels) return null;
  const language = uiLanguage(root.lang);

  return (
    <footer className="mt-auto shrink-0 pt-10 text-xs leading-5.5 text-muted-foreground">
      <nav aria-label={labels.footer}>
        <div className="mb-3">
          <p>{ui('shell.appDownload')}</p>
          <div className="flex flex-wrap items-center gap-x-2">
            <a
              href="https://apps.apple.com/us/app/boutlet/id6809626044"
              target="_blank"
              rel="noopener noreferrer"
              className={`${linkClassName} inline-flex items-center gap-0.5`}
            >
              App Store
              <ArrowUpRight aria-hidden="true" className="size-3" strokeWidth={1.75} />
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="https://play.google.com/store/apps/details?id=io.boutlet.app"
              target="_blank"
              rel="noopener noreferrer"
              className={`${linkClassName} inline-flex items-center gap-0.5`}
            >
              Google Play
              <ArrowUpRight aria-hidden="true" className="size-3" strokeWidth={1.75} />
            </a>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-2">
          <Link to={`/terms/${language}`} className={linkClassName}>
            {labels.terms}
          </Link>
          <span aria-hidden="true">·</span>
          <Link to={`/privacy/${language}`} className={linkClassName}>
            {labels.privacy}
          </Link>
        </div>
        <a href="mailto:support@boutlet.io" className={linkClassName}>
          support@boutlet.io
        </a>
        <ul
          aria-label={ui('shell.languages_1a723')}
          className="mt-3 flex flex-wrap items-center gap-x-2"
        >
          {(
            [
              ['en', 'English'],
              ['ja', '日本語'],
              ['ko', '한국어'],
            ] as const
          ).map(([locale, label], index) => (
            <li key={locale} className="flex items-center gap-x-2">
              {index > 0 && <span aria-hidden="true">·</span>}
              <a
                href={getLanguageHref(locale)}
                lang={locale}
                aria-current={language === locale ? 'true' : undefined}
                aria-disabled={isLanguageLoading || undefined}
                className={linkClassName}
                onClick={(event) => {
                  if (
                    event.button !== 0 ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                  )
                    return;
                  event.preventDefault();
                  if (!isLanguageLoading) setLanguage(locale);
                }}
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </footer>
  );
}
