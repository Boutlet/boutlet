import * as React from 'react';

export const PopoverSpotlightContext = React.createContext<{
  popup: HTMLElement | null;
  setPopup: (element: HTMLElement | null) => void;
} | null>(null);

function setPopoverRef<T>(ref: React.Ref<T> | undefined, element: T | null) {
  if (typeof ref === 'function') return ref(element);
  if (ref) ref.current = element;
}

/** Registers the rendered element without losing caller refs or React 19 ref cleanup. */
export function usePopoverElementRef<T extends HTMLElement>(
  ref: React.Ref<T> | undefined,
  register: ((element: T | null) => void) | undefined,
) {
  return React.useCallback(
    (element: T | null) => {
      register?.(element);
      const cleanup = setPopoverRef(ref, element);

      return () => {
        register?.(null);
        if (typeof cleanup === 'function') cleanup();
        else setPopoverRef(ref, null);
      };
    },
    [ref, register],
  );
}

type Rect = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>;

/** Clips to the backdrop's own coordinate space, leaving a rounded trigger cutout. */
export function getPopoverSpotlightClipPath(
  width: number,
  height: number,
  rect: Rect,
  radius: number,
): string | undefined {
  const left = Math.max(0, rect.left);
  const top = Math.max(0, rect.top);
  const right = Math.min(width, rect.right);
  const bottom = Math.min(height, rect.bottom);
  if (right <= left || bottom <= top) return undefined;

  const r = Math.max(0, Math.min(radius, (right - left) / 2, (bottom - top) / 2));
  return `path(evenodd, "M0 0H${width}V${height}H0Z M${left + r} ${top}H${right - r}A${r} ${r} 0 0 1 ${right} ${top + r}V${bottom - r}A${r} ${r} 0 0 1 ${right - r} ${bottom}H${left + r}A${r} ${r} 0 0 1 ${left} ${bottom - r}V${top + r}A${r} ${r} 0 0 1 ${left + r} ${top}Z")`;
}

function getVisibleTriggerRect(trigger: Element, view: Window, padding: number): Rect {
  const bounds = trigger.getBoundingClientRect();
  const rect = {
    left: bounds.left - padding,
    top: bounds.top - padding,
    right: bounds.right + padding,
    bottom: bounds.bottom + padding,
  };

  // A trigger inside an overflow container must not reveal content beyond that container.
  for (
    let ancestor = trigger.parentElement;
    ancestor;
    ancestor = ancestor.parentElement
  ) {
    const style = view.getComputedStyle(ancestor);
    const clipX = /auto|scroll|hidden|clip/.test(style.overflowX);
    const clipY = /auto|scroll|hidden|clip/.test(style.overflowY);
    if (!clipX && !clipY) continue;
    const clip = ancestor.getBoundingClientRect();
    if (clipX) {
      rect.left = Math.max(rect.left, clip.left);
      rect.right = Math.min(rect.right, clip.right);
    }
    if (clipY) {
      rect.top = Math.max(rect.top, clip.top);
      rect.bottom = Math.min(rect.bottom, clip.bottom);
    }
  }
  return rect;
}

export function usePopoverSpotlight(
  backdrop: HTMLElement | null,
  popup: HTMLElement | null,
  enabled: boolean,
  padding = 4,
) {
  const [clipPath, setClipPath] = React.useState<string>();

  React.useLayoutEffect(() => {
    const view = backdrop?.ownerDocument.defaultView;
    if (!enabled || !backdrop || !popup || !view) return;

    let frame = 0;
    let trigger: Element | null = null;
    let previousPath: string | null | undefined = null;

    const measure = () => {
      frame = 0;
      // Keep the last cutout through the closing transition; idle kept-mounted popovers do no work.
      if (!popup.hasAttribute('data-open')) return;
      if (
        !trigger?.isConnected ||
        trigger.getAttribute('aria-expanded') !== 'true' ||
        trigger.getAttribute('aria-controls') !== popup.id
      ) {
        trigger = popup.id
          ? popup.ownerDocument.querySelector(
              `[aria-controls="${CSS.escape(popup.id)}"][aria-expanded="true"]`,
            )
          : null;
      }

      let nextPath: string | undefined;
      if (trigger && trigger.getClientRects().length > 0) {
        const bounds = backdrop.getBoundingClientRect();
        const rect = getVisibleTriggerRect(trigger, view, padding);
        const scaleX = bounds.width / backdrop.offsetWidth || 1;
        const scaleY = bounds.height / backdrop.offsetHeight || 1;
        const corner = view.getComputedStyle(trigger).borderTopLeftRadius;
        const radius = corner.includes('%')
          ? (Math.min(trigger.clientWidth, trigger.clientHeight) * parseFloat(corner)) /
            100
          : parseFloat(corner) || 0;
        nextPath = getPopoverSpotlightClipPath(
          backdrop.offsetWidth,
          backdrop.offsetHeight,
          {
            left: (rect.left - bounds.left) / scaleX,
            top: (rect.top - bounds.top) / scaleY,
            right: (rect.right - bounds.left) / scaleX,
            bottom: (rect.bottom - bounds.top) / scaleY,
          },
          radius + padding,
        );
      }
      if (nextPath !== previousPath) {
        previousPath = nextPath;
        setClipPath(nextPath);
      }
      // Tracks scrolling, resizing, layout shifts, and animated triggers without changing their DOM.
      frame = view.requestAnimationFrame(measure);
    };

    const observer = new MutationObserver(() => {
      if (!frame) measure();
    });
    observer.observe(popup, { attributes: true, attributeFilter: ['data-open'] });
    measure();
    return () => {
      view.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [backdrop, enabled, padding, popup]);

  return enabled && popup ? clipPath : undefined;
}
