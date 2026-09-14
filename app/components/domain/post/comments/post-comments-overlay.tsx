import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { PostItem, PostReactionMenuProvider } from '~/components/domain/post/post-item';
import { seedStreamedList } from '~/lib/lists/infinite-list';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import { refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import { postDetailOptions } from '~/lib/posts/post-detail';

import {
  CommentComposer,
  type CommentViewer,
  PostCommentsList,
  PostCommentsProvider,
  usePostCommentsUI,
} from './index';
import { PostCommentsDialog } from './post-comments-dialog';
import { PostCommentsDrawer } from './post-comments-drawer';
import {
  type OpenPostComments as OpenPost,
  PostCommentsOverlayContext as Context,
} from './post-comments-overlay-context';

const mobileQuery = '(max-width: 799px)';
const subscribeMobile = (notify: () => void) => {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
};

/** Mount once outside VirtualMasonry. The opener may disappear while this stays mounted. */
export function PostCommentsOverlayProvider({
  scope,
  viewer,
  children,
}: {
  scope: HomePostsScope;
  viewer: CommentViewer | null;
  children: ReactNode;
}) {
  const client = useQueryClient();
  const [selected, setSelected] = useState<{
    id: string;
    intent: 'read' | 'write';
    trigger: HTMLElement;
    sequence: number;
  } | null>(null);
  const [open, setOpen] = useState(false);
  const sequence = useRef(0);
  const fallbackFocus = useRef<HTMLDivElement>(null);
  const [positions] = useState(() => new Map<string, number>());
  const openPost: OpenPost = useCallback(
    (post, resources, intent, trigger) => {
      seedStreamedList(client, postPreviewKey(scope, post.id), {
        items: [post],
        nextCursor: null,
        resources,
        fetchedAt: Date.now(),
      });
      setSelected({ id: post.id, intent, trigger, sequence: ++sequence.current });
      setOpen(true);
    },
    [client, scope],
  );
  return (
    <Context.Provider value={openPost}>
      <div ref={fallbackFocus} tabIndex={-1} className="outline-none">
        {children}
      </div>
      {selected && (
        <OverlaySession
          key={JSON.stringify([scope, selected.id])}
          scope={scope}
          viewer={viewer}
          selected={selected}
          open={open}
          onOpenChange={setOpen}
          positions={positions}
          finalFocus={() =>
            selected.trigger.isConnected
              ? selected.trigger
              : (fallbackFocus.current ?? false)
          }
        />
      )}
    </Context.Provider>
  );
}
function OverlaySession({
  scope,
  viewer,
  selected,
  open,
  onOpenChange,
  finalFocus,
  positions,
}: {
  scope: HomePostsScope;
  viewer: CommentViewer | null;
  selected: { id: string; intent: 'read' | 'write'; sequence: number };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  finalFocus: () => HTMLElement | false;
  positions: Map<string, number>;
}) {
  const client = useQueryClient();
  const query = useInfiniteQuery({
    ...postDetailOptions(client, scope, selected.id),
    queryKey: postPreviewKey(scope, selected.id),
    enabled: false,
  });
  const page = query.data?.pages[0];
  const post = page?.items[0];
  if (!post || !page) return null;
  // Keep the provider above both shells so a breakpoint change preserves the draft.
  return (
    <PostCommentsProvider
      postId={post.id}
      scope={scope}
      viewer={viewer}
      postAuthorId={post.authorId}
    >
      <OverlayContent
        post={post}
        scope={scope}
        resources={page.resources}
        open={open}
        onOpenChange={onOpenChange}
        finalFocus={finalFocus}
        selected={selected}
        positions={positions}
      />
    </PostCommentsProvider>
  );
}
function OverlayContent({
  post,
  scope,
  resources,
  open,
  onOpenChange,
  finalFocus,
  selected,
  positions,
}: {
  post: SafePost;
  scope: HomePostsScope;
  resources: HomePostsPage['resources'];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  finalFocus: () => HTMLElement | false;
  selected: { id: string; intent: 'read' | 'write'; sequence: number };
  positions: Map<string, number>;
}) {
  const client = useQueryClient();
  const mobile = useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia(mobileQuery).matches,
    () => false,
  );
  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [expanded, setExpanded] = useState(false);
  const ui = usePostCommentsUI();
  const request = useRef(ui.requestCompose);
  useEffect(() => {
    request.current = ui.requestCompose;
  }, [ui.requestCompose]);
  const data = useRef(ui.data);
  useEffect(() => {
    data.current = ui.data;
  }, [ui.data]);
  useEffect(() => {
    if (!open) return;
    void data.current.refresh();
    if (selected.intent === 'write') request.current();
  }, [open, selected.sequence, selected.intent]);
  const positionKey = `${post.id}:${mobile ? 'drawer' : 'dialog'}`;
  useLayoutEffect(() => {
    if (!scrollElement || !open) return;
    scrollElement.scrollTo({ top: positions.get(positionKey) ?? 0, behavior: 'instant' });
    const remember = () => positions.set(positionKey, scrollElement.scrollTop);
    scrollElement.addEventListener('scroll', remember, { passive: true });
    return () => {
      remember();
      scrollElement.removeEventListener('scroll', remember);
    };
  }, [scrollElement, open, positionKey, positions]);
  const Shell = mobile ? PostCommentsDrawer : PostCommentsDialog;
  return (
    <Shell
      open={open}
      onOpenChange={onOpenChange}
      finalFocus={finalFocus}
      titleRef={titleRef}
      scrollRef={setScrollElement}
      composer={<CommentComposer />}
    >
      {!mobile && (
        <div className="mb-6 space-y-3 border-b border-border-subtle pb-6">
          <PostReactionMenuProvider>
            <PostItem
              post={post}
              scope={scope}
              language={scope.language}
              resources={resources}
              refreshFiles={() => refreshCachedPostFiles(client, scope, post.id)}
              expanded={expanded}
              onExpandedChange={setExpanded}
              onCommentClick={() => ui.requestCompose()}
            />
          </PostReactionMenuProvider>
          <Link
            to={`/posts/${encodeURIComponent(post.id)}`}
            onClick={() => onOpenChange(false)}
            className="text-primary inline-block text-sm"
          >
            포스트 상세 보기
          </Link>
        </div>
      )}
      <PostCommentsList
        scrollElement={scrollElement}
        autoLoad={open && Boolean(scrollElement)}
      />
    </Shell>
  );
}

const postPreviewKey = (scope: HomePostsScope, postId: string) =>
  ['lists', 'posts', scope, { postId, preview: true }] as const;
