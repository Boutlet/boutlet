import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import {
  CommentComposer,
  PostCommentsList,
  PostCommentsProvider,
} from '~/components/domain/post/comments';
import { PostCommentsDialog } from '~/components/domain/post/comments/post-comments-dialog';
import { PostCommentsDrawer } from '~/components/domain/post/comments/post-comments-drawer';
import { Button } from '~/components/ui/primitives/button';
import { Switch } from '~/components/ui/primitives/switch';
import type { CommentDTO, PostCommentsController } from '~/lib/posts/comments';
import { PostCommentsStore } from '~/lib/posts/comments/post-comments-store';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';

const author = {
  id: 'comment-preview-me',
  displayName: '키토',
  handle: 'kitto',
  currentAvatar: null,
};
const other = {
  id: 'comment-preview-other',
  displayName: '지민',
  handle: 'jimin',
  currentAvatar: null,
};
const POST_ID = 'comments-preview';
const seedComment = (id: string, content: string, own = false): CommentDTO => ({
  id,
  postId: POST_ID,
  parentCommentId: null,
  authorId: own ? author.id : other.id,
  author: own ? author : other,
  content,
  status: 'ACTIVE',
  createdAt: '2026-09-14T02:00:00.000Z',
  updatedAt: '2026-09-14T02:00:00.000Z',
  editedAt: null,
  replyCount: 0,
  reactionCount: 0,
  reactions: [],
  replies: [],
});

function createFixture(loggedIn: boolean) {
  let fail = false;
  let active = true;
  let sequence = 0;
  const first = {
    ...seedComment(
      'comment-one',
      '자료의 출처와 맥락을 함께 살펴보면 좋겠어요. @{kitto}님은 어떻게 생각하시나요?',
    ),
    replyCount: 3,
    reactionCount: 2,
    reactions: [
      { userId: other.id, kind: 'INSIGHTFUL' as const },
      { userId: author.id, kind: 'LIKE' as const },
    ],
  };
  const replyItems = Array.from({ length: 3 }, (_, index) => ({
    ...seedComment(
      `reply-${index}`,
      `답글 ${index + 1}: 자세한 근거를 덧붙여볼게요.`,
      index === 0,
    ),
    parentCommentId: first.id,
  }));
  first.replies = [replyItems[0]];
  const roots = [
    first,
    seedComment(
      'comment-own',
      '직접 작성한 댓글이에요. 수정, 삭제, 답글을 확인할 수 있어요.',
      true,
    ),
    seedComment(
      'comment-long',
      '여러 관점을 모아 함께 살펴보는 과정이 중요하다고 생각해요. '.repeat(8),
    ),
    seedComment('comment-more', '더 보기로 불러온 댓글입니다.'),
  ];
  const database = new Map(
    [...roots, ...replyItems].map((comment) => [comment.id, comment]),
  );
  const created = new Map<string, CommentDTO>();
  const initialPage = { items: roots.slice(0, 2), cursor: '2' };
  const wait = async (signal: AbortSignal) => {
    const shouldFail = fail;
    await new Promise((resolve) => setTimeout(resolve, 500));
    signal.throwIfAborted();
    if (shouldFail) throw new Error('연결이 끊겼어요. 다시 시도해주세요.');
  };
  const store = new PostCommentsStore(
    {
      postId: POST_ID,
      viewerId: loggedIn ? author.id : null,
      isCurrent: () => active,
      read: async (signal, { parentCommentId, cursor }) => {
        await wait(signal);
        const items = [...database.values()].filter(
          (comment) => comment.parentCommentId === (parentCommentId ?? null),
        );
        const start = cursor ? Number(cursor) : 0;
        return {
          items: items
            .slice(start, start + 2)
            .map((item) =>
              item.parentCommentId
                ? item
                : {
                    ...item,
                    replies: [...database.values()]
                      .filter((reply) => reply.parentCommentId === item.id)
                      .slice(0, 1),
                  },
            ),
          cursor: start + 2 < items.length ? String(start + 2) : null,
        };
      },
      create: async (input, key, signal) => {
        await wait(signal);
        const existing = created.get(key);
        if (existing)
          return {
            ...existing,
            ...(existing.parentCommentId
              ? { parentReplyCount: database.get(existing.parentCommentId)?.replyCount }
              : {}),
          };
        const comment = {
          ...seedComment(`server-${++sequence}`, input.content, true),
          parentCommentId: input.parentCommentId ?? null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        database.set(comment.id, comment);
        if (comment.parentCommentId) {
          const parent = database.get(comment.parentCommentId)!;
          database.set(parent.id, { ...parent, replyCount: parent.replyCount + 1 });
        }
        created.set(key, comment);
        return {
          ...comment,
          ...(comment.parentCommentId
            ? { parentReplyCount: database.get(comment.parentCommentId)?.replyCount }
            : {}),
        };
      },
      update: async (id, content, signal) => {
        await wait(signal);
        const item = {
          ...database.get(id)!,
          content,
          editedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        database.set(id, item);
        return item;
      },
      remove: async (id, signal) => {
        await wait(signal);
        const ids = [...database.values()]
          .filter((comment) => comment.id === id || comment.parentCommentId === id)
          .map((comment) => comment.id);
        const parentIds = new Set(
          ids
            .map((key) => database.get(key)?.parentCommentId)
            .filter((parentId): parentId is string => !!parentId),
        );
        ids.forEach((key) => database.delete(key));
        for (const parentId of parentIds) {
          const parent = database.get(parentId);
          if (parent)
            database.set(parentId, {
              ...parent,
              replyCount: [...database.values()].filter(
                (item) => item.parentCommentId === parentId,
              ).length,
            });
        }
        return { commentId: id, deletedCommentIds: ids, deletedCount: ids.length };
      },
      react: async (id, kind, selected, signal) => {
        await wait(signal);
        const item = database.get(id)!;
        const reactions = item.reactions.filter(
          (reaction) => reaction.userId !== author.id || reaction.kind !== kind,
        );
        if (selected) reactions.push({ userId: author.id, kind });
        database.set(id, { ...item, reactions, reactionCount: reactions.length });
      },
      report: async (_id, _reason, signal) => {
        await wait(signal);
      },
      withCount: async (_delta, request) => request(),
      newKey: () => `comment-story-key-${++sequence}`,
    },
    initialPage,
  );
  store.receiveViewer(loggedIn ? author : null);
  return {
    store,
    initialPage,
    setFail: (value: boolean) => {
      fail = value;
    },
    activate: () => {
      active = true;
      store.receiveViewer(loggedIn ? author : null);
      store.seed(initialPage);
    },
    dispose: () => {
      active = false;
      store.reset();
    },
  };
}

export function PostCommentsStory() {
  const [loggedIn, setLoggedIn] = useState(true);
  const [fail, setFail] = useState(false);
  const [version, setVersion] = useState(0);
  const [shell, setShell] = useState<'inline' | 'dialog' | 'drawer'>('inline');
  const [open, setOpen] = useState(false);
  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const focusRef = useRef<HTMLDivElement | null>(null);
  const fixture = useMemo(() => {
    void version;
    return createFixture(loggedIn);
  }, [loggedIn, version]);
  const { store } = fixture;
  useEffect(() => {
    fixture.activate();
    return fixture.dispose;
  }, [fixture]);
  useEffect(() => fixture.setFail(fail), [fixture, fail]);
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
  const controller: PostCommentsController = {
    ...snapshot,
    loadMore: store.loadMore,
    loadReplies: store.loadReplies,
    create: store.create,
    update: store.update,
    remove: store.remove,
    toggleReaction: store.toggleReaction,
    report: store.report,
    refresh: store.refresh,
    retryCreate: store.retryCreate,
    discardFailedCreate: store.discardFailedCreate,
    setDraft: store.setDraft,
    setMode: store.setMode,
    clearMutationError: store.clearMutationError,
  };
  const viewer = loggedIn ? author : null;
  const Shell = shell === 'drawer' ? PostCommentsDrawer : PostCommentsDialog;
  return (
    <StorySection
      title="댓글"
      description="공통 목록과 작성창을 상세 영역, 다이얼로그, Drawer에서 재사용합니다. 댓글 API와 멘션 검색은 모두 로컬 데이터로 처리하고 응답을 500ms 지연합니다."
    >
      <StoryControls>
        <Button
          size="sm"
          appearance="outline"
          onClick={() => {
            setOpen(false);
            setShell('inline');
          }}
        >
          상세 영역
        </Button>
        <Button
          size="sm"
          appearance="outline"
          onClick={() => {
            setShell('dialog');
            setOpen(true);
          }}
        >
          다이얼로그
        </Button>
        <Button
          size="sm"
          appearance="outline"
          onClick={() => {
            setShell('drawer');
            setOpen(true);
          }}
        >
          Drawer
        </Button>
        <Button
          size="sm"
          appearance="ghost"
          onClick={() => setVersion((value) => value + 1)}
        >
          초기화
        </Button>
        <label htmlFor="comments-story-login" className="flex items-center gap-2 text-sm">
          <Switch
            id="comments-story-login"
            checked={loggedIn}
            onCheckedChange={setLoggedIn}
          />
          로그인
        </label>
        <label htmlFor="comments-story-fail" className="flex items-center gap-2 text-sm">
          <Switch
            id="comments-story-fail"
            checked={fail}
            onCheckedChange={(value) => {
              fixture.setFail(value);
              setFail(value);
            }}
          />
          요청 실패
        </label>
      </StoryControls>
      <PreviewCanvas>
        <div
          ref={focusRef}
          tabIndex={-1}
          className="mx-auto w-full max-w-xl outline-none"
        >
          <PostCommentsProvider
            postId={POST_ID}
            scope={{ viewerId: viewer?.id ?? null, language: 'ko', theme: 'dark' }}
            viewer={viewer}
            controller={controller}
            mentionSearch={async (query) =>
              [author, other].filter((user) => user.handle.includes(query))
            }
          >
            {shell === 'inline' ? (
              <div className="rounded-2xl border border-border-subtle bg-surface-raised">
                <div ref={setScrollElement} className="max-h-100 overflow-auto p-5">
                  <PostCommentsList scrollElement={scrollElement} />
                </div>
                <div className="border-t border-border-subtle p-3">
                  <CommentComposer />
                </div>
              </div>
            ) : (
              <>
                <p className="py-10 text-center text-sm text-muted-foreground">
                  목록, 답글, 초안은 창을 닫아도 유지됩니다.
                </p>
                <Shell
                  open={open}
                  onOpenChange={setOpen}
                  scrollRef={setScrollElement}
                  finalFocus={() => focusRef.current ?? false}
                  titleRef={titleRef}
                  composerInputRef={composerInputRef}
                  composer={<CommentComposer inputRef={composerInputRef} />}
                >
                  {shell === 'dialog' && (
                    <div className="mb-6 border-b border-border-subtle pb-5">
                      <h3 className="mb-2 font-semibold">함께 이야기해볼까요?</h3>
                      <p className="text-sm leading-6">
                        데스크톱에서는 포스트 본문을 보면서 같은 댓글 목록을 사용할 수
                        있습니다.
                      </p>
                    </div>
                  )}
                  <PostCommentsList scrollElement={scrollElement} />
                </Shell>
              </>
            )}
          </PostCommentsProvider>
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}
