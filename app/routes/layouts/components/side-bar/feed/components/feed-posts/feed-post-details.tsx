import {
  startTransition,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import type { SafeComment, SafePost } from '~/common/types/data.types';
import { useMobileQuery } from '~/hooks/use-media-query';
import { cn } from '~/lib/utils';
import type {
  RenderCodeHtmlsById,
  RenderFilesById,
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';
import { useFeedStore } from '~/stores/use-feed-store';

import PostActions from './components/post-actions/post-actions';
import PostComments from './components/post-comments/post-comments';
import PostWriteComment from './components/post-comments/post-write-comment';
import PostDetailsContent from './components/post-details/post-details-content';
import PostDetailsPremiumPaywall from './components/post-details/post-details-premium-paywall';

interface Props {
  post: SafePost;
  filesById: RenderFilesById;
  codeHtmlsById: RenderCodeHtmlsById;
  paywallsByKey: RenderPaywallsByKey;
  lockedPaywallsByKey: RenderLockedPaywallsByKey;
  scrollRef: React.RefObject<HTMLDivElement>;
  className?: string;
}

export default function FeedPostDetails({
  post,
  filesById,
  codeHtmlsById,
  paywallsByKey,
  lockedPaywallsByKey,
  scrollRef,
  className,
}: Props) {
  const { requestRestoreListScroll } = useFeedStore();

  // 댓글
  const [replyTo, setReplyTo] = useState<SafeComment | null>(null); // 답글 대상 댓글 (대댓글 작성 시)
  const [editTo, setEditTo] = useState<SafeComment | null>(null); // 수정 대상 댓글
  const [focusKey, setFocusKey] = useState<number | null>(0); // 포커싱 제어 키

  // 앵커 노출 상태
  const aAnchorRef = useRef<HTMLDivElement | null>(null);
  const bAnchorRef = useRef<HTMLDivElement | null>(null);
  const [isAVisible, setIsAVisible] = useState(false);
  const [isBVisible, setIsBVisible] = useState(false);
  const [isForcedVisible, setIsForcedVisible] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  // 상세 진입 시 스크롤 최상단으로 이동
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    el.scrollTop = 0;
  }, [scrollRef, post?.id]);

  // 상세 페이지 벗어날 때 스크롤 복원하도록
  useEffect(() => {
    return () => {
      requestRestoreListScroll();
    };
  }, [requestRestoreListScroll]);

  // 댓글 작성 클릭 핸들러
  const handleCommentClick = () => {
    setEditTo(null);
    setReplyTo(null);
    setIsForcedVisible(true);
    setFocusKey((prev) => prev + 1);
  };

  // 답글 작성 핸들러
  const handleReplyTo = (comment: SafeComment) => {
    setEditTo(null);
    setReplyTo(comment);
  };

  // 수정 작성 핸들러
  const handleEditTo = (comment: SafeComment) => {
    setReplyTo(null);
    setEditTo(comment);
  };

  // 앵커 노출 상태 감지
  useEffect(() => {
    const aEl = aAnchorRef.current;
    const bEl = bAnchorRef.current;
    if (!aEl && !bEl) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === aEl) {
            setIsAVisible(entry.isIntersecting);
          }
          if (entry.target === bEl) {
            setIsBVisible(entry.isIntersecting);
          }
        }
      },
      {
        root: null,
        threshold: 0.01,
      },
    );
    if (aEl) observer.observe(aEl);
    if (bEl) observer.observe(bEl);
    return () => observer.disconnect();
  }, []);

  // A/B 둘 다 안 보이면 강제 노출 상태 해제
  useEffect(() => {
    if (!isAVisible && !isBVisible && !isFocused) {
      startTransition(() => {
        setIsForcedVisible(false);
      });
    }
  }, [isAVisible, isBVisible, isFocused]);

  // B 앵커 또는 포커스 중 하나라도 보이면 댓글 입력창 노출
  const showWriteComment = useMemo(() => {
    return isForcedVisible || isBVisible || isFocused;
  }, [isForcedVisible, isBVisible, isFocused]);

  const isMobile = useMobileQuery();
  const padding = useMemo(() => {
    return {
      pl: 'pl-4 t:pl-5 t:@sm:pl-5.5 t:@md:pl-6 @lg:pl-7 @xl:pl-8 @2xl:pl-9 @3xl:pl-10',
      pr: 'pr-4 t:pr-5 t:@sm:pr-5.5 t:@md:pr-6 @lg:pr-7 @xl:pr-8 @2xl:pr-9 @3xl:pr-10',
      px: 'px-4 t:px-5 t:@sm:px-5.5 t:@md:px-6 @lg:px-7 @xl:px-8 @2xl:px-9 @3xl:px-10',
    };
  }, []);

  const canAccessPostContent =
    post.accessMode !== 'PREMIUM' ||
    Object.values(paywallsByKey).some((paywall) => paywall.scope === 'POST');

  return (
    <div
      className={cn(
        '@container flex h-full w-full flex-col items-start bg-background',
        'min-h-[calc(100dvh-var(--header-m-h)-49px)] t:min-h-[calc(100vh-var(--header-t-h)-49px)] d:min-h-[calc(100vh-var(--header-d-h)-49px)] @4xl:mx-auto @4xl:w-200',
        className,
      )}
    >
      {/* 포스트 내용 */}
      {canAccessPostContent ? (
        <PostDetailsContent
          post={post}
          filesById={filesById}
          codeHtmlsById={codeHtmlsById}
          paywallsByKey={paywallsByKey}
          lockedPaywallsByKey={lockedPaywallsByKey}
          padding={padding}
          userPostsType="link"
        />
      ) : (
        <PostDetailsPremiumPaywall
          post={post}
          filesById={filesById}
          lockedPaywallsByKey={lockedPaywallsByKey}
          className={cn(padding.px, 'mb-8')}
        />
      )}

      {/* A앵커 */}
      <div ref={aAnchorRef} className={cn('mt-4 mb-5 w-full', padding.px)}>
        <PostActions
          post={post}
          onCommentClick={handleCommentClick}
          size="md"
          className="border-t border-b py-4"
        />
      </div>

      {/* B앵커 */}
      <div ref={bAnchorRef} className={cn('w-full shrink-0 grow', padding.px)}>
        <PostComments
          post={post}
          onEdit={handleEditTo}
          onReply={handleReplyTo}
          size="md"
          userPostsType="sheet"
          className="bg-transparent px-0 pt-0 @sm:px-1 @md:px-2 @lg:px-3 @xl:px-4 @2xl:px-5 dark:bg-transparent"
        />
      </div>

      {/* 댓글 입력 창: 포커스, A, B 앵커에 따라 보임 */}
      <div
        className={cn(
          'sticky bottom-0! z-40 w-full transition-all duration-200',
          showWriteComment
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-3 opacity-0',
        )}
      >
        <div className={cn('w-full', !isMobile ? padding.px : null)}>
          <PostWriteComment
            post={post}
            focusKey={focusKey}
            editTo={editTo}
            setEditTo={setEditTo}
            replyTo={replyTo}
            setReplyTo={setReplyTo}
            onFocusChange={(focused) => setIsFocused(focused)}
            onEdited={() => setEditTo(null)}
            onReplied={() => setReplyTo(null)}
            className="bg-input py-4 @md:px-4 @md:py-5"
          />
        </div>
      </div>
    </div>
  );
}
