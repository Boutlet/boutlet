import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { cn } from 'tailwind-variants';

/** Keep the composer aligned with the post while its surface fills main. */
export function PostCommentsComposerBar({
  shown,
  bottom,
  children,
}: {
  shown: boolean;
  bottom: number;
  children: ReactNode;
}) {
  const anchorRef = useRef<HTMLDivElement>(null);
  const [insets, setInsets] = useState({ left: 0, right: 0 });

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const main = anchor?.closest('main');
    if (!anchor || !main) return;
    const measure = () => {
      const anchorRect = anchor.getBoundingClientRect();
      const mainRect = main.getBoundingClientRect();
      const left = Math.max(0, anchorRect.left - mainRect.left);
      const right = Math.max(0, mainRect.right - anchorRect.right);
      setInsets((previous) =>
        previous.left === left && previous.right === right ? previous : { left, right },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(anchor);
    observer.observe(main);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  return (
    <div
      ref={anchorRef}
      style={{ bottom: `max(${bottom}px, var(--boutlet-native-overlay-inset, 0px))` }}
      className="sticky bottom-0 z-30 shrink-0 d:mx-5"
    >
      <div
        data-comments-composer-bar={shown ? 'visible' : 'hidden'}
        inert={!shown || undefined}
        aria-hidden={!shown || undefined}
        style={{
          marginLeft: -insets.left,
          marginRight: -insets.right,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
        className={cn(
          'border-t border-border bg-surface py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]',
          'transition-[translate,opacity,visibility] duration-150 ease-out motion-reduce:translate-y-0 motion-reduce:transition-none',
          shown
            ? 'visible translate-y-0 opacity-100'
            : 'pointer-events-none invisible translate-y-3 opacity-0',
        )}
      >
        {children}
      </div>
    </div>
  );
}
