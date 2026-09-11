import DOMPurify from 'dompurify';
import { useMemo, useSyncExternalStore } from 'react';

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
  const cleanHtml = useMemo(
    () => (typeof DOMPurify.sanitize === 'function' ? DOMPurify.sanitize(html) : null),
    [html],
  );
  const sanitized = useSyncExternalStore(subscribe, () => cleanHtml, serverSnapshot);

  return sanitized === null ? (
    <div className={className} aria-busy="true">
      <span className="text-sm text-muted-foreground">콘텐츠를 불러오고 있습니다</span>
    </div>
  ) : (
    <div className={className} dangerouslySetInnerHTML={{ __html: sanitized }} />
  );
}
