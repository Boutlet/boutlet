import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { useUiTranslation } from '~/lib/i18n';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import { CommentComposer, PostCommentsList, usePostCommentsUI } from './index';
import { PostCommentsComposerBar } from './post-comments-composer-bar';

/** The same content, anchored inside the detail page's real #root scroller. */
export function PostCommentsSection({ composeRequest = 0 }: { composeRequest?: number }) {
  const text = useUiTranslation();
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
        aria-label={text('comments.postComments_4dcec')}
        className="mt-8 min-h-40 shrink-0 grow scroll-mt-5 px-1 pb-6 d:px-5"
      >
        <h2 className="mb-6 text-lg font-semibold">{text('comments.comment_6d4e9')}</h2>
        <PostCommentsList scrollElement={root} autoLoad={Boolean(root)} />
      </section>
      <PostCommentsComposerBar shown={shown} bottom={keyboardInset}>
        <CommentComposer focusEnabled={shown} />
      </PostCommentsComposerBar>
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
