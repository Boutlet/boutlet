import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { useUiTranslation } from '~/lib/i18n';

/** Feed widgets are post previews; the official widget remains interactive in detail/editor. */
export function PostWidgetPreview({
  to,
  children,
}: {
  to?: string;
  children: ReactNode;
}) {
  const ui = useUiTranslation();
  if (!to) return children;

  return (
    <div data-slot="post-widget-preview" className="relative isolate min-w-0">
      <div
        data-slot="post-widget-preview-body"
        inert
        className="pointer-events-none relative z-0 [&_a]:hidden [&_button]:hidden [&_figcaption]:hidden"
      >
        {children}
      </div>
      <Link
        to={to}
        data-slot="post-widget-preview-link"
        aria-label={ui('posts.viewPost_40a36')}
        className="absolute inset-0 z-10 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
    </div>
  );
}
