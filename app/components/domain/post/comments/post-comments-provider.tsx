import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react';

import { useUiTranslation } from '~/lib/i18n';
import {
  type CommentAuthor,
  type CommentDTO,
  type CommentsPage,
  usePostComments,
} from '~/lib/posts/comments';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import {
  COMMENT_MAX_LENGTH,
  commentLength,
  rememberPendingReplyThreads,
} from './comment-utils';
import {
  CommentsContext,
  type CommentsData,
  type CommentViewer,
  ContentContext,
} from './post-comments-context';

export type { CommentViewer } from './post-comments-context';

export type PostCommentsProviderProps = {
  postId: string;
  scope: HomePostsScope;
  viewer: CommentViewer | null;
  postAuthorId?: string | null;
  initialPage?: CommentsPage;
  onLoginRequest?: () => void;
  children: ReactNode;
  /** Optional controller keeps previews and other hosts independent of transport. */
  controller?: CommentsData;
  mentionSearch?: (query: string, signal?: AbortSignal) => Promise<CommentAuthor[]>;
};
export function PostCommentsProvider(props: PostCommentsProviderProps) {
  const key = `${props.scope.viewerId ?? 'guest'}:${props.postId}`;
  return props.controller ? (
    <CommentsSession key={key} {...props} data={props.controller} />
  ) : (
    <ConnectedCommentsSession key={key} {...props} />
  );
}
function ConnectedCommentsSession(props: PostCommentsProviderProps) {
  const data = usePostComments({
    postId: props.postId,
    scope: props.scope,
    viewer: props.viewer,
    initialPage: props.initialPage,
  });
  return <CommentsSession {...props} data={data} />;
}
function CommentsSession({
  postId,
  scope,
  viewer,
  postAuthorId,
  onLoginRequest,
  mentionSearch,
  children,
  data,
}: PostCommentsProviderProps & { data: CommentsData }) {
  const ui = useUiTranslation();
  const [isFocused, setFocused] = useState(false);
  const [expandedThreads, setExpandedThreads] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const rememberedThreads = useMemo(
    () =>
      rememberPendingReplyThreads(expandedThreads, data.comments, data.repliesByParent),
    [expandedThreads, data.comments, data.repliesByParent],
  );
  // A reply may finish while this host is remounted. Remember pending/failed
  // parents before rendering children, rather than deriving expansion from flags.
  if (rememberedThreads !== expandedThreads) setExpandedThreads(rememberedThreads);
  const expandThread = useCallback((parentId: string) => {
    setExpandedThreads((previous) =>
      previous.has(parentId) ? previous : new Set([...previous, parentId]),
    );
  }, []);
  const [focusRequest, setFocusRequest] = useState(0);
  const [handledFocusRequest, acknowledgeFocus] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const draftRevision = useRef(0);
  const { setDraft: saveDraft, setMode: saveMode } = data;
  const setDraft = useCallback(
    (value: string) => {
      draftRevision.current += 1;
      saveDraft(value);
    },
    [saveDraft],
  );
  const setMode = useCallback(
    (value: CommentsData['mode']) => {
      draftRevision.current += 1;
      saveMode(value);
    },
    [saveMode],
  );
  const latest = useRef(data);
  latest.current = data;
  const allComments = [
    ...data.comments,
    ...Object.values(data.repliesByParent).flatMap((page) => page.items),
    ...data.comments.flatMap((comment) => comment.replies),
  ];
  const activeMode = data.mode;
  const target =
    activeMode.type === 'create'
      ? null
      : (allComments.find((comment) => comment.id === activeMode.commentId) ?? null);
  const requireLogin = useCallback(() => {
    if (viewer && viewer.id === scope.viewerId) return true;
    setNotice(ui('comments.logInToLeaveAComment_f7764'));
    (onLoginRequest ?? openLoginDialog)();
    return false;
  }, [viewer, scope.viewerId, onLoginRequest, ui]);
  const requestFocus = () => setFocusRequest((value) => value + 1);
  const requestCompose = useCallback(() => {
    if (!requireLogin()) return;
    if (latest.current.mode.type === 'edit') setDraft('');
    setMode({ type: 'create' });
    setFocusRequest((value) => value + 1);
  }, [requireLogin, setDraft, setMode]);
  const requestReply = useCallback(
    (comment: CommentDTO) => {
      if (!requireLogin()) return;
      expandThread(comment.parentCommentId ?? comment.id);
      setMode({ type: 'reply', commentId: comment.id });
      setDraft(
        comment.parentCommentId && comment.author?.handle
          ? `@{${comment.author.handle}} `
          : '',
      );
      setFocusRequest((value) => value + 1);
    },
    [requireLogin, setDraft, setMode, expandThread],
  );
  const requestEdit = useCallback(
    (comment: CommentDTO) => {
      if (!requireLogin()) return;
      setMode({ type: 'edit', commentId: comment.id });
      setDraft(comment.content);
      setFocusRequest((value) => value + 1);
    },
    [requireLogin, setDraft, setMode],
  );
  const cancelMode = () => {
    setMode({ type: 'create' });
    setDraft('');
    requestFocus();
  };
  const submit = async () => {
    if (submittingRef.current || !requireLogin()) return;
    const content = data.draft.trim();
    if (!content || commentLength(content) > COMMENT_MAX_LENGTH) return;
    if (data.mode.type !== 'create' && !target) {
      setNotice(ui('comments.weCouldnTFindThatCommentPleaseReloadTheComments_f17e6'));
      return;
    }
    const revision = draftRevision.current;
    const draft = data.draft;
    const mode = data.mode;
    if (mode.type === 'reply' && target)
      expandThread(target.parentCommentId ?? target.id);
    submittingRef.current = true;
    setSubmitting(true);
    setNotice(null);
    try {
      const result =
        mode.type === 'edit'
          ? await data.update(mode.commentId, content)
          : await data.create({
              content,
              ...(mode.type === 'reply' && target
                ? { parentCommentId: target.parentCommentId ?? target.id }
                : {}),
            });
      if (
        result &&
        draftRevision.current === revision &&
        latest.current.draft === draft &&
        JSON.stringify(latest.current.mode) === JSON.stringify(mode)
      ) {
        data.setDraft('');
        data.setMode({ type: 'create' });
      }
      if (!result) setNotice(ui('comments.weCouldnTSendItYourTextIsSavedSo_f1e7c'));
    } catch {
      setNotice(ui('comments.weCouldnTSendItYourTextIsSavedSo_f1e7c'));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };
  const contentData = useMemo(
    () => ({
      comments: data.comments,
      status: data.status,
      error: data.error,
      mutationError: data.mutationError,
      hasMore: data.hasMore,
      loadingMore: data.loadingMore,
      repliesByParent: data.repliesByParent,
      loadMore: data.loadMore,
      loadReplies: data.loadReplies,
      create: data.create,
      update: data.update,
      remove: data.remove,
      toggleReaction: data.toggleReaction,
      report: data.report,
      refresh: data.refresh,
      retryCreate: data.retryCreate,
      discardFailedCreate: data.discardFailedCreate,
      clearMutationError: data.clearMutationError,
    }),
    [
      data.comments,
      data.status,
      data.error,
      data.mutationError,
      data.hasMore,
      data.loadingMore,
      data.repliesByParent,
      data.loadMore,
      data.loadReplies,
      data.create,
      data.update,
      data.remove,
      data.toggleReaction,
      data.report,
      data.refresh,
      data.retryCreate,
      data.discardFailedCreate,
      data.clearMutationError,
    ],
  );
  const contentContext = useMemo(
    () => ({
      data: contentData,
      expandedThreads: rememberedThreads,
      expandThread,
      viewer,
      postAuthorId,
      language: scope.language,
      requestReply,
      requestEdit,
      requireLogin,
    }),
    [
      contentData,
      rememberedThreads,
      expandThread,
      viewer,
      postAuthorId,
      scope.language,
      requestReply,
      requestEdit,
      requireLogin,
    ],
  );
  return (
    <CommentsContext.Provider
      value={{
        data,
        viewer,
        postId,
        postAuthorId,
        language: scope.language,
        mode: data.mode,
        draft: data.draft,
        setDraft,
        target,
        isFocused,
        setFocused,
        focusRequest,
        handledFocusRequest,
        acknowledgeFocus,
        submitting,
        notice,
        setNotice,
        requireLogin,
        requestCompose,
        requestReply,
        requestEdit,
        cancelMode,
        submit,
        mentionSearch,
      }}
    >
      <ContentContext.Provider value={contentContext}>{children}</ContentContext.Provider>
    </CommentsContext.Provider>
  );
}
