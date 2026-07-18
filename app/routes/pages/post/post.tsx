import {
  startTransition,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { IoArrowBackOutline } from 'react-icons/io5';
import {
  type LoaderFunctionArgs,
  useNavigate,
  useParams,
  useRouteLoaderData,
} from 'react-router';

import { postPageLoader } from '~/.server/controllers/home/home.controller';
import type { ChannelPreview, SafeComment } from '~/common/types/data.types';
import { Button } from '~/components/ui/button';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useLanguage } from '~/hooks/use-language';
import { useMobileQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { scrollToTopInstant } from '~/lib/scroll';
import { cn } from '~/lib/utils';
import {
  normalizePostI18nLocale,
  resolveLocalizedPostTitle,
} from '~/routes/layouts/components/post/renderer/utils/post-document-i18n';
import PostActions from '~/routes/layouts/components/side-bar/feed/components/feed-posts/components/post-actions/post-actions';
import PostChannel from '~/routes/layouts/components/side-bar/feed/components/feed-posts/components/post-actions/post-channel';
import PostMore from '~/routes/layouts/components/side-bar/feed/components/feed-posts/components/post-actions/post-more';
import PostComments from '~/routes/layouts/components/side-bar/feed/components/feed-posts/components/post-comments/post-comments';
import PostWriteComment from '~/routes/layouts/components/side-bar/feed/components/feed-posts/components/post-comments/post-write-comment';
import { useFeedStore } from '~/stores/use-feed-store';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import PostContent from './components/post-content';

export const loader = async (args: LoaderFunctionArgs) => {
  return postPageLoader(args);
};

// NOTE: 포스트 본문 페이지 메타의 경우 feed 레이아웃의 메타를 그대로 상속

export default function PostPage() {
  const { t } = useRootLoaderData();
  const { langOrSlug } = useParams();
  const urlLocale = normalizePostI18nLocale(langOrSlug ?? '');
  const [language, setLanguage] = useLanguage();
  const effectiveLang = urlLocale ?? language;
  const { postDetails } = useRouteLoaderData('routes/layouts/feed');
  const { post } = postDetails;

  // 다국어 경로 접속 시 language 쿠키 동기화 (loader Set-Cookie + UI revalidation)
  const syncedLocaleRef = useRef<string | null>(null);
  useEffect(() => {
    if (!urlLocale || urlLocale === language) return;
    if (syncedLocaleRef.current === urlLocale) return;
    syncedLocaleRef.current = urlLocale;
    setLanguage(urlLocale);
  }, [urlLocale, language, setLanguage]);

  const navigate = useNavigate();
  const handleBack = () => {
    if (window.history.state?.idx > 0) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };
  const handleChannelClick = (channel: ChannelPreview) => {
    navigate(`/channels/${channel.slug}`);
  };

  const headerTitle = post
    ? resolveLocalizedPostTitle({
        i18n: post.i18n,
        fallbackTitle: post.title,
        lang: effectiveLang,
      })
    : null;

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
    const el = useRootScrollStore.getState().getRootEl();
    if (!el) return;
    scrollToTopInstant(el);
  }, [post.id]);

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
  }, [post.id]);

  // A/B 둘 다 안 보이면 강제 노출 상태 해제
  useEffect(() => {
    if (!isAVisible && !isBVisible && !isFocused) {
      startTransition(() => {
        setIsForcedVisible(false);
      });
    }
  }, [isAVisible, isBVisible, isFocused]);

  // A/B 앵커 또는 포커스 중 하나라도 보이면 댓글 입력창 노출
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

  // ? 모바일일 경우 사이드바 피드탭 열기 (URL 진입 시 1회만 sync, 이후 sidebar navigation 존중)
  // const isDesktop = useDesktopQuery();
  // const { setPost } = useFeedStore();
  // const { tab, handleTabChange } = useSideBarStore();
  // const syncedSidebarPostIdRef = useRef<string | null>(null);
  // useLayoutEffect(() => {
  //   if (isDesktop || !post) return;
  //   if (syncedSidebarPostIdRef.current === post.id) return;
  //   syncedSidebarPostIdRef.current = post.id;
  //   setPost(post);
  //   if (tab !== SideBarTab.FEED) {
  //     handleTabChange(SideBarTab.FEED, true);
  //   }
  //   // eslint-disable-next-line react-hooks/exhaustive-deps
  // }, [isDesktop, post.id]);

  // 페이지 벗어날 때 스크롤 복원 요청
  useEffect(() => {
    return () => {
      useFeedStore.getState().requestRestoreListScroll();
    };
  }, []);

  return (
    <div className="flex w-full justify-center">
      <div
        className={cn(
          '@container flex w-full flex-col items-start t:w-164',
          'min-h-[calc(100dvh-var(--header-m-h))] t:min-h-[calc(100vh-var(--header-t-h))] d:min-h-[calc(100vh-var(--header-d-h))] @4xl:mx-auto',
        )}
      >
        {/* 포스트 해더 */}
        <div className="relative bottom-[40px] hidden w-full items-center justify-between gap-2 d:flex">
          <div className="flex items-center gap-2">
            <Tooltip>
              <TooltipTrigger>
                <Button
                  variant="ghost"
                  size="icon-fit"
                  onClick={handleBack}
                  className="text-foreground/40"
                >
                  <IoArrowBackOutline />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{t.words.back}</TooltipContent>
            </Tooltip>
          </div>
          {/* 가운데 */}
          {headerTitle ? (
            <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 overflow-hidden text-start">
              <PreviewCard>
                <PreviewCardTrigger
                  render={(props) => (
                    <div {...props} className="min-w-0">
                      <h1 className="max-h-8.5 max-w-55 truncate text-xs tracking-tight text-muted-foreground d:max-w-110 d:text-[13px]">
                        {headerTitle}
                      </h1>
                    </div>
                  )}
                />
                <PreviewCardContent className="w-full p-5 t:w-115">
                  <h1 className="text-sm font-semibold">{headerTitle}</h1>
                </PreviewCardContent>
              </PreviewCard>
            </div>
          ) : null}
          {/* 우측 */}
          <div className="flex items-center gap-0.5">
            {post.channel && post.channel.status !== 'DELETED' && (
              <PostChannel
                post={post}
                side="bottom"
                variant="header"
                className="shrink-0"
                onClick={handleChannelClick}
              />
            )}
            <PostMore post={post} variant="header" iconClassName="size-4.5" />
          </div>
        </div>

        {/* 포스트 내용 */}
        <PostContent padding={padding} locale={urlLocale} className="pt-4 d:pt-0" />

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
            className="bg-transparent px-0 pt-0 @sm:px-0.5 @sm:pt-0.5 @md:px-1.5 @md:pt-1 dark:bg-transparent"
          />
        </div>

        {/* 댓글 입력 창: 포커스, B 앵커에 따라 보임 */}
        <div
          className={cn(
            'sticky bottom-0! z-40 w-full bg-background-home transition-all duration-200',
            showWriteComment
              ? 'pointer-events-auto translate-y-0 opacity-100'
              : 'pointer-events-none translate-y-3 opacity-0',
          )}
        >
          <div
            className={cn(
              'relative bottom-0 w-full t:bottom-4',
              !isMobile ? 'px-4' : null,
            )}
          >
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
              className="bg-background-home! py-4 @md:px-4 @md:py-5"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
