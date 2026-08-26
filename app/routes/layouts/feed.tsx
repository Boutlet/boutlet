import { useEffect, useMemo } from 'react';
import {
  type LoaderFunctionArgs,
  type MetaFunction,
  Outlet,
  useLocation,
} from 'react-router';

import { feedLoader } from '~/.server/controllers/feed.controller';
import ImageFullscreen from '~/components/dialogs/image-fullscreen';
import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import useFeed from '~/hooks/use-feed/use-feed';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useNotifications from '~/hooks/use-notifications/use-notifications';
import useShortcuts from '~/hooks/use-shortcuts';
import useSideBar from '~/hooks/use-side-bar';
import useSideMenu from '~/hooks/use-side-menu';
import useStream from '~/hooks/use-stream/use-stream';
import { buildChannelMetaTags } from '~/lib/seo/channel-meta';
import { getHomeUrlLocale, resolveHomePageLocale } from '~/lib/seo/home-meta';
import {
  buildChannelCollectionPageJsonLd,
  buildSocialMediaPostingJsonLd,
  buildWebsiteJsonLd,
} from '~/lib/seo/json-ld';
import {
  buildPostHreflangMetaTags,
  buildPostOgLocaleMetaTags,
} from '~/lib/seo/post-meta';
import { cn, getPostPath, normalizeMetaText } from '~/lib/utils';
import {
  resolveLocalizedPostDescription,
  resolveLocalizedPostTitle,
} from '~/routes/layouts/components/post/renderer/utils/post-document-i18n';
import { useFeedStore } from '~/stores/use-feed-store';
import { useFullscreenStore } from '~/stores/use-fullscreen-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import ChannelDialog from './components/channel/channel-dialog';
import LoginForm from './components/header/components/user-form/login-form';
import UserFormDialog from './components/header/components/user-form/user-form-dialog';
import HeaderFeed from './components/header/header-feed';
import HeaderPost from './components/header/header-post';
import { useRefreshSignedFiles } from './components/post/renderer/hooks/use-refresh-signed-files';
import PostCommentsDialog from './components/side-bar/feed/components/feed-posts/components/post-comments/post-comments-dialog';
import PostCommentsDrawer from './components/side-bar/feed/components/feed-posts/components/post-comments/post-comments-drawer';
import PostCurateDialog from './components/side-bar/feed/components/feed-posts/components/post-curate/post-curate-dialog';
import MobileBar from './components/side-bar/mobile-bar';
import SideMenu from './components/side-menu/side-menu';
import SidePanels from './components/side-panels/side-panels';
import useFeedLoaderData from './hooks/use-feed-loader-data';

export const loader = async (args: LoaderFunctionArgs) => {
  return feedLoader(args);
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, location }) => {
  if (!loaderData) return [];

  const { postDetails, channel, t, urlLocale } = loaderData;
  const isPrivate = postDetails?.post?.channel?.visibility === 'PRIVATE';

  if (postDetails?.post) {
    const { post } = postDetails;
    const localizedTitle = resolveLocalizedPostTitle({
      i18n: post.i18n,
      fallbackTitle: post.title,
      lang: urlLocale ?? post.lang,
    });
    let localizedDescription = resolveLocalizedPostDescription({
      i18n: post.i18n,
      fallbackDescription: post.previewText,
      lang: urlLocale ?? post.lang,
    });
    if (localizedDescription?.startsWith(localizedTitle)) {
      localizedDescription = localizedDescription.substring(localizedTitle.length).trim();
    }
    const title = localizedTitle
      ? normalizeMetaText(localizedTitle)
      : `${post.author.displayName}: ${localizedDescription.substring(0, 60).trim()}`;
    const pageLang = urlLocale ?? post.lang;
    const canonicalUrl = `https://www.boutlet.io${getPostPath(post)}`;
    const pageUrl = `https://www.boutlet.io${getPostPath(post, urlLocale)}`;
    return [
      { title },
      {
        name: 'description',
        content: localizedDescription,
      },
      {
        tagName: 'link',
        rel: 'canonical',
        href: canonicalUrl,
      },
      ...buildPostHreflangMetaTags({ post }),
      {
        property: 'og:url',
        content: pageUrl,
      },
      {
        property: 'og:title',
        content: title,
      },
      {
        property: 'og:description',
        content: localizedDescription,
      },
      {
        property: 'og:image',
        content:
          (post.thumbnailFile?.renderCache?.imageVariants?.large?.url ??
            post.thumbnailFile?.renderCache?.imageVariants?.medium?.url ??
            post.thumbnailFile?.renderCache?.original?.url) ||
          'https://cdn.boutlet.io/images/medium/logo-thumbnail.png',
      },
      {
        property: 'og:image:alt',
        content: title,
      },
      ...buildPostOgLocaleMetaTags({ post, pageLang }),
      {
        property: 'og:site_name',
        content: 'Boutlet',
      },
      {
        property: 'og:type',
        content: 'article',
      },
      {
        property: 'article:author',
        content: post.author.displayName,
      },
      {
        property: 'article:published_time',
        content: post.publishedAt.toISOString(),
      },
      {
        property: 'article:modified_time',
        content: post.updatedAt.toISOString(),
      },
      {
        name: 'twitter:card',
        content: 'summary_large_image',
      },
      {
        name: 'twitter:site',
        content: '@boutlet',
      },
      {
        name: 'twitter:title',
        content: title,
      },
      {
        name: 'twitter:description',
        content: localizedDescription,
      },
      {
        name: 'twitter:image',
        content:
          (post.thumbnailFile?.renderCache?.imageVariants?.large?.url ??
            post.thumbnailFile?.renderCache?.imageVariants?.medium?.url ??
            post.thumbnailFile?.renderCache?.original?.url) ||
          'https://cdn.boutlet.io/images/medium/logo-thumbnail.png',
      },
      {
        name: 'robots',
        content: isPrivate ? 'noindex,nofollow' : 'index,follow',
      },
    ];
  }

  const channelPath = channel ? `/channels/${encodeURIComponent(channel.slug)}` : null;
  if (channel && channelPath && location.pathname === channelPath) {
    return buildChannelMetaTags({ channel, siteTitle: t.meta.title });
  }

  return [];
};

export default function FeedLayout() {
  const { channelSlug, channel, postDetails, urlLocale } = useFeedLoaderData();
  const {
    channelOpen,
    setChannelOpen,
    commentDialogOpen,
    setCommentDialogOpen,
    selectedPost,
    curateDialogOpen,
    setCurateDialogOpen,
    loginOpen,
    setLoginOpen,
  } = useSideMenu();
  const { tab, toggleTabChange } = useSideBar();

  useShortcuts();
  useStream();
  const { post, filesById, codeHtmlsByPostId, paywallsByPostId, lockedPaywallsByPostId } =
    useFeed();
  useNotifications();

  // 파일 새로고침 훅
  const {
    fullscreen,
    fullscreenSrc,
    fullscreenFileId,
    setFullscreen,
    setFullscreenSrc,
    handleImageClick,
  } = useFullscreenStore();
  const { fetchRefreshedFiles, refreshFile } = useRefreshSignedFiles();
  const handleRefreshFullscreenUrl = async () => {
    if (!fullscreenFileId) return;
    const response = await fetchRefreshedFiles([fullscreenFileId]);
    if (response.ok === false) return;
    if (response.data.filesById) {
      const refreshed = response.data.filesById[fullscreenFileId];
      const nextUrl =
        refreshed?.renderCache?.original?.url || refreshed?.publicUrl || fullscreenSrc;
      if (nextUrl) {
        setFullscreenSrc(nextUrl);
      }
    }
  };

  const location = useLocation();
  const homeUrlLocale = getHomeUrlLocale(location.pathname);
  const isHomePath =
    location.pathname === '/' ||
    location.pathname === '/en' ||
    location.pathname === '/ko' ||
    location.pathname === '/ja';
  const isComposePath = location.pathname.startsWith('/compose');
  const isPostEditPath = /\/posts\/[^/]+\/edit\/?$/.test(location.pathname);
  const skipSmoothFade = isComposePath || isPostEditPath;
  const replayKey = useMemo(() => {
    if (post) return post.id;
    if (location.pathname.startsWith('/notifications')) return 'notifications';
    if (location.pathname.startsWith('/bookmarks')) return 'bookmarks';
    if (isComposePath) return 'compose';
    if (isPostEditPath) return 'post-edit';
    if (location.pathname.startsWith('/channels') && channelSlug) return channelSlug;
    return 'feed';
  }, [post, location.pathname, channelSlug, isComposePath, isPostEditPath]);

  // sideBar와 on/off 동기화
  const { setLoginOpen: setLoginOpenSideBar } = useSideBarStore();
  useEffect(() => {
    if (!loginOpen) {
      setLoginOpenSideBar(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loginOpen]);

  const isDesktop = useDesktopQuery();

  const jsonLd =
    postDetails && postDetails.post
      ? buildSocialMediaPostingJsonLd({
          post: postDetails.post,
          lang: urlLocale ?? postDetails.post.lang,
          urlLocale,
          publisherName: 'Boutlet',
        })
      : channel
        ? buildChannelCollectionPageJsonLd({
            channel,
            publisherName: 'Boutlet',
          })
        : isHomePath
          ? buildWebsiteJsonLd({
              pageLocale: resolveHomePageLocale(homeUrlLocale, 'ko'),
              urlLocale: homeUrlLocale,
            })
          : buildWebsiteJsonLd();

  // 언마운트시 Feed Store 초기화
  useEffect(() => {
    return () => {
      useFeedStore.getState().reset();
    };
  }, []);

  return (
    <>
      <script
        id="boutlet-json-ld"
        data-json-ld="boutlet"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd),
        }}
      />
      <div className="bg-background-home">
        {postDetails?.post && !isDesktop ? <HeaderPost /> : <HeaderFeed />}
        <div
          className={cn(
            'relative mx-auto flex min-h-[calc(100dvh-var(--header-m-h))] w-full max-w-8xl t:min-h-[calc(100vh-var(--header-t-h))] d:min-h-[calc(100vh-var(--header-d-h))]',
          )}
        >
          {/* 좌측 메뉴 */}
          <SideMenu />

          {/* 메인 컨텐츠 */}
          <main className="max-w-dvw grow d:z-2">
            {/* compose/edit: SmoothFadeIn(transform/filter)가 sticky를 깨서 우회 */}
            {skipSmoothFade ? (
              <div className="h-full w-full">
                <Outlet />
              </div>
            ) : (
              <SmoothFadeIn
                offsetX={0}
                replayKey={replayKey}
                opacityDuration={post?.id ? 0.05 : 0.1}
                filterDuration={post?.id ? 0.07 : 0.12}
                moveDuration={post?.id ? 0.07 : 0.12}
                className="h-full w-full"
              >
                <Outlet />
              </SmoothFadeIn>
            )}
          </main>

          {/* 우측 패널 */}
          <SidePanels />

          {/* 모바일인 경우 모바일바 노출 */}
          {!postDetails?.post && !isDesktop && (
            <MobileBar tab={tab} onTabChange={toggleTabChange} />
          )}

          {/* 코멘트 다이얼로그 */}
          {isDesktop ? (
            <PostCommentsDialog
              open={commentDialogOpen}
              onOpenChange={setCommentDialogOpen}
              post={selectedPost}
              filesById={filesById}
              codeHtmlsById={codeHtmlsByPostId[selectedPost?.id || ''] || {}}
              paywallsByKey={paywallsByPostId[selectedPost?.id || ''] || {}}
              lockedPaywallsByKey={lockedPaywallsByPostId[selectedPost?.id || ''] || {}}
              onImageClick={handleImageClick}
              onRefreshFile={refreshFile}
              userPostsType="none"
            />
          ) : (
            <PostCommentsDrawer
              open={commentDialogOpen}
              onOpenChange={setCommentDialogOpen}
              post={selectedPost}
            />
          )}

          {/* 채널 다이얼로그 */}
          <ChannelDialog
            open={channelOpen}
            onOpenChange={setChannelOpen}
            type="side-menu"
          />

          {/* 큐레이트 다이얼로그 */}
          <PostCurateDialog
            open={curateDialogOpen}
            onOpenChange={setCurateDialogOpen}
            post={selectedPost}
          />

          {/* 이미지 풀스크린 */}
          <ImageFullscreen
            open={fullscreen}
            onOpenChange={setFullscreen}
            src={fullscreenSrc || ''}
            refreshUrl={handleRefreshFullscreenUrl}
          />

          {/* 로그인/회원가입 다이얼로그 */}
          <UserFormDialog open={loginOpen} onOpenChange={setLoginOpen}>
            <LoginForm />
          </UserFormDialog>
        </div>
      </div>
    </>
  );
}
