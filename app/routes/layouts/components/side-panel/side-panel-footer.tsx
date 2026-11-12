import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';

import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';
import { BOUTLET_APPLICATION } from '~/lib/seo/mobile-app';

const linkClassName =
  'rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

export function SidePanelFooter() {
  const ui = useUiTranslation();
  const root = useRootLoaderData();
  const labels = root?.t.legal;
  if (!labels) return null;

  return (
    <footer className="mt-auto shrink-0 pt-6 text-xs leading-5.5 text-muted-foreground compact-sidebar:pt-3 compact-sidebar:leading-5">
      <nav aria-label={labels.footer}>
        <div className="mb-3 compact-sidebar:mb-2">
          <p>{ui('shell.appDownload')}</p>
          <div className="flex flex-wrap items-center gap-x-2">
            <a
              href={BOUTLET_APPLICATION.iosStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`${linkClassName} inline-flex items-center gap-0.5`}
            >
              App Store
              <ArrowUpRight aria-hidden="true" className="size-3" strokeWidth={1.75} />
            </a>
            <span aria-hidden="true">·</span>
            <a
              href={BOUTLET_APPLICATION.androidStoreUrl}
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
          <Link to="/docs" prefetch="none" className={linkClassName}>
            {labels.docs}
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/terms" className={linkClassName}>
            {labels.terms}
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/privacy" className={linkClassName}>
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
