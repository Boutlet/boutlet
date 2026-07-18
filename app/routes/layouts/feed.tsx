import { useEffect, useMemo } from 'react';
import {
  type LoaderFunctionArgs,
  type MetaFunction,
  Outlet,
  useLocation,
} from 'react-router';

import { feedLoader } from '~/.server/controllers/feed.controller';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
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
import BookmarkSheet from './components/me/bookmark/bookmark-sheet';
// import MobileHome from './components/mobile-home/mobile-home';
import PostEditor from './components/post/editor/post-editor';
import PostEditorDialog from './components/post/editor/post-editor-dialog';
import { useRefreshSignedFiles } from './components/post/renderer/hooks/use-refresh-signed-files';
import PostCommentsDialog from './components/side-bar/feed/components/feed-posts/components/post-comments/post-comments-dialog';
import PostCommentsDrawer from './components/side-bar/feed/components/feed-posts/components/post-comments/post-comments-drawer';
import MobileBar from './components/side-bar/mobile-bar';
import SideMenu from './components/side-menu/side-menu';
import SidePanels from './components/side-panels/side-panels';
import useFeedLoaderData from './hooks/use-feed-loader-data';
import { usePostDraft } from './hooks/use-post-draft';

export const loader = async (args: LoaderFunctionArgs) => {
  return feedLoader(args);
};

export const meta: MetaFunction<typeof loader> = ({ data, location }) => {
  if (!data) return [];

  const { postDetails, channel, t, urlLocale } = data;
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
    writePostOpen,
    setWritePostOpen,
    editPostOpen,
    setEditPostOpen,
    editPostData,
    setEditPostData,
    channelOpen,
    setChannelOpen,
    commentDialogOpen,
    setCommentDialogOpen,
    selectedPost,
    loginOpen,
    setLoginOpen,
  } = useSideMenu();
  const { tab, toggleTabChange, bookmarkOpen, setBookmarkOpen } = useSideBar();

  useShortcuts();
  useStream();
  const { post, filesById, codeHtmlsByPostId, paywallsByPostId, lockedPaywallsByPostId } =
    useFeed();
  useNotifications();
  const postDraft = usePostDraft();

  // 포스트 작성 에디터 초기값 초안으로 적용
  const writeEditorInitialValue = useMemo(() => {
    if (postDraft.draft) {
      return {
        postId: postDraft.draft.id,
        updatedAt: postDraft.draft.updatedAt,
        structure: (postDraft.draft.document?.structure as PostDocumentV1) || null,
        filesById: postDraft.filesById,
        linkPreviewsById: postDraft.linkPreviewsById,
        paywallsByKey: postDraft.paywallsByKey,
        attachments: postDraft.attachments,
      };
    }
    return null;
  }, [postDraft]);

  // 포스트 수정 에디터 초기값 적용
  const editEditorInitialValue = useMemo(() => {
    if (editPostData?.post) {
      return {
        postId: editPostData.post.id,
        updatedAt: editPostData.post.lastEditedAt || editPostData.post.publishedAt,
        structure: (editPostData.post.document?.structure as PostDocumentV1) || null,
        filesById: editPostData.filesById,
        linkPreviewsById: editPostData.linkPreviewsById ?? {},
        paywallsByKey: editPostData.paywallsByKey,
        attachments: editPostData.attachments,
      };
    }
    return null;
  }, [editPostData]);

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
  const replayKey = useMemo(() => {
    if (post) return post.id;
    if (location.pathname.startsWith('/notifications')) return 'notifications';
    if (location.pathname.startsWith('/bookmarks')) return 'bookmarks';
    if (location.pathname.startsWith('/channels') && channelSlug) return channelSlug;
    return 'feed';
  }, [post, location.pathname, channelSlug]);

  // sideBar와 on/off 동기화
  const {
    setWritePostOpen: setWritePostOpenSideBar,
    setLoginOpen: setLoginOpenSideBar,
    setEditPostOpen: setEditPostOpenSideBar,
  } = useSideBarStore();
  useEffect(() => {
    if (!loginOpen) {
      setLoginOpenSideBar(false);
    }
    if (!writePostOpen) {
      setWritePostOpenSideBar(false);
    }
    if (!editPostOpen) {
      setEditPostOpenSideBar(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loginOpen, writePostOpen, editPostOpen]);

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

          {/* 포스트 !작성! 다이얼로그 */}
          <PostEditorDialog
            open={writePostOpen}
            onOpenChange={setWritePostOpen}
            className="max-h-[calc(100dvh-2rem)] min-h-150 min-w-full p-0 t:max-h-[calc(100vh-3rem)]! t:min-w-200"
          >
            <PostEditor
              className="max-h-[calc(100dvh-2rem)] t:max-h-[calc(100vh-3rem)]!"
              initialValue={writeEditorInitialValue}
              autoSave
              onSaved={(data) => {
                postDraft.setDraft(data.draft);
                postDraft.setFilesById(data.filesById);
                postDraft.setLinkPreviewsById(data.linkPreviewsById ?? {});
                postDraft.setPaywallsByKey(data.paywallsByKey);
                postDraft.setAttachments(data.attachments);
              }}
              onDelete={() => {
                postDraft.setDraft(null);
                postDraft.setFilesById({});
                postDraft.setLinkPreviewsById({});
                postDraft.setPaywallsByKey({});
                postDraft.setAttachments([]);
              }}
              onPublish={() => {
                postDraft.setDraft(null);
                postDraft.setFilesById({});
                postDraft.setLinkPreviewsById({});
                postDraft.setPaywallsByKey({});
                postDraft.setAttachments([]);
                setWritePostOpen(false);
              }}
              onClose={() => setWritePostOpen(false)}
            />
          </PostEditorDialog>

          {/* 포스트 ?수정? 다이얼로그 */}
          <PostEditorDialog
            open={editPostOpen}
            className="max-h-[calc(100dvh-2rem)] min-h-150 min-w-full p-0 t:max-h-[calc(100vh-3rem)]! t:min-w-200"
          >
            <PostEditor
              className="max-h-[calc(100dvh-2rem)] t:max-h-[calc(100vh-3rem)]!"
              initialValue={editEditorInitialValue as any}
              autoSave={false}
              editMode={true}
              onSaved={() => {
                setEditPostData(null);
                setEditPostOpen(false);
              }}
              onClose={() => {
                setEditPostData(null);
                setEditPostOpen(false);
              }}
            />
          </PostEditorDialog>

          {/* 채널 다이얼로그 */}
          <ChannelDialog
            open={channelOpen}
            onOpenChange={setChannelOpen}
            type="side-menu"
          />

          {/* 북마크 시트 */}
          <BookmarkSheet open={bookmarkOpen} onOpenChange={setBookmarkOpen} />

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
