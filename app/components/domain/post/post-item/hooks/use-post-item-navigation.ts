import { type MouseEvent, useCallback } from 'react';
import { useHref, useNavigate } from 'react-router';

const interactiveSelector = [
  'a',
  'button',
  'input',
  'textarea',
  'select',
  'summary',
  '[role="button"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[contenteditable]:not([contenteditable="false"])',
  '[data-no-post-open]',
  'video[controls]',
  'audio[controls]',
  'iframe',
].join(',');

/** Delegate only the noninteractive card surface, including its padding and author row. */
export function usePostItemNavigation(
  postId: string,
  enabled = true,
  detailPath?: string,
) {
  const to = detailPath ?? `/posts/${encodeURIComponent(postId)}`;
  const href = useHref(to);
  const navigate = useNavigate();
  const open = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        window.getSelection()?.isCollapsed === false
      )
        return;
      const target = event.target;
      if (
        !(target instanceof Element) ||
        !event.currentTarget.contains(target) ||
        target.closest(interactiveSelector)
      )
        return;
      if (event.button !== 0 && event.button !== 1) return;
      event.preventDefault();
      if (event.button === 1 || event.metaKey || event.ctrlKey || event.shiftKey) {
        window.open(href, '_blank', 'noopener,noreferrer');
      } else {
        void navigate(to);
      }
    },
    [href, navigate, to],
  );
  return {
    to,
    onClick: enabled ? open : undefined,
    onAuxClick: enabled ? open : undefined,
  };
}
