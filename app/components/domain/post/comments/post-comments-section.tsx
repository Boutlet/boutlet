import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import { CommentComposer, PostCommentsList, usePostCommentsUI } from './index';

/** The same content, anchored inside the detail page's real #root scroller. */
export function PostCommentsSection({ composeRequest = 0 }: { composeRequest?: number }) {
  const keyboardInset = useSyncExternalStore(subscribeViewport, viewportInset, () => 0);
  const root = useRootScrollStore((state) => state.rootEl);
  const section = useRef<HTMLElement>(null);
  const ui = usePostCommentsUI();
  const requestCompose = useRef(ui.requestCompose);
  useEffect(() => {
    requestCompose.current = ui.requestCompose;
  }, [ui.requestCompose]);
  const [visible, setVisible] = useState(false);
  const [seenRequest, setSeenRequest] = useState(0);
  useEffect(() => {
    const target = section.current;
    if (!target || !root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const inside = entries.some((entry) => entry.isIntersecting);
        setVisible(inside);
        if (inside) setSeenRequest(composeRequest);
      },
      { root, threshold: 0 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [root, composeRequest]);
  useEffect(() => {
    if (!composeRequest) return;
    section.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    requestCompose.current();
  }, [composeRequest]);
  const active = ui.isFocused || ui.mode.type !== 'create' || Boolean(ui.draft);
  const shown = visible || composeRequest > seenRequest || active;
  return (
    <>
      <section
        ref={section}
        id="post-comments"
        aria-label="포스트 댓글"
        className="mt-8 min-h-40 scroll-mt-5 px-1 pb-6"
      >
        <h2 className="mb-6 text-lg font-semibold">댓글</h2>
        <PostCommentsList scrollElement={root} autoLoad={Boolean(root)} />
      </section>
      <div
        style={{ bottom: keyboardInset }}
        className={`sticky bottom-0 z-30 bg-surface py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ${shown ? '' : 'pointer-events-none invisible'}`}
      >
        <CommentComposer hidden={!shown} />
      </div>
    </>
  );
}

// Mobile browsers may shrink only the visual viewport when the keyboard opens.
function viewportInset() {
  const viewport = window.visualViewport;
  return viewport
    ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
    : 0;
}
function subscribeViewport(notify: () => void) {
  const viewport = window.visualViewport;
  viewport?.addEventListener('resize', notify);
  viewport?.addEventListener('scroll', notify);
  window.addEventListener('resize', notify);
  return () => {
    viewport?.removeEventListener('resize', notify);
    viewport?.removeEventListener('scroll', notify);
    window.removeEventListener('resize', notify);
  };
}
