import DOMPurify from 'dompurify';
import { useMemo, useSyncExternalStore } from 'react';

import { useUiTranslation } from '~/lib/i18n';

const subscribe = () => () => {};
const serverSnapshot = () => null;

/** DOMPurify needs a browser DOM. Never emit untrusted HTML from the server fallback. */
export function PostSanitizedHtml({
  html,
  className,
}: {
  html: string;
  className?: string;
}) {
  const ui = useUiTranslation();
  const cleanHtml = useMemo(
    () => (typeof DOMPurify.sanitize === 'function' ? DOMPurify.sanitize(html) : null),
    [html],
  );
  const sanitized = useSyncExternalStore(subscribe, () => cleanHtml, serverSnapshot);

  return sanitized === null ? (
    <div className={className} aria-busy="true">
      <span className="text-sm text-muted-foreground">
        {ui('posts.loadingContent_22ed5')}
      </span>
    </div>
  ) : (
    <div className={className} dangerouslySetInnerHTML={{ __html: sanitized }} />
  );
}
