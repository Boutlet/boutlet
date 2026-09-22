import { Link } from 'react-router';

import useRootLoaderData from '~/hooks/use-root-loader-data';
import { uiLanguage } from '~/lib/i18n';

const linkClassName =
  'rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

export function SidePanelFooter() {
  const root = useRootLoaderData();
  const labels = root?.t.legal;
  if (!labels) return null;
  const language = uiLanguage(root.lang);

  return (
    <footer className="mt-auto shrink-0 pt-10 text-xs leading-6 text-muted-foreground">
      <nav aria-label={labels.footer}>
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
