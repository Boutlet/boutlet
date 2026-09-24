import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';

import useRootLoaderData from '~/hooks/use-root-loader-data';
import { uiLanguage, useUiTranslation } from '~/lib/i18n';

const linkClassName =
  'rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

export function SidePanelFooter() {
  const ui = useUiTranslation();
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
      </nav>
    </footer>
  );
}
