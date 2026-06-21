import { useEffect, useMemo } from 'react';
import { type LoaderFunctionArgs, type MetaFunction, Outlet } from 'react-router';

import { defaultLoader } from '~/.server/controllers/default.controller';
import { MAX_PANEL_WIDTH, MIN_PANEL_WIDTH } from '~/common/config';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import useFeedSideBar from '~/hooks/use-feed/use-feed-side-bar';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useNotifications from '~/hooks/use-notifications/use-notifications';
import useQueries from '~/hooks/use-queries';
import { useResizable } from '~/hooks/use-resizable';
import useShortcuts from '~/hooks/use-shortcuts';
import useSideBar from '~/hooks/use-side-bar';
import useStream from '~/hooks/use-stream/use-stream';
import { buildDefaultJsonLd } from '~/lib/seo/json-ld';
import { cn, getPostPath, normalizeMetaText } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarPosition, SideBarTab } from '~/stores/use-side-bar-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

import ChannelDialog from './components/channel/channel-dialog';
import Header from './components/header/header';
import BookmarkSheet from './components/me/bookmark/bookmark-sheet';
import PostEditor from './components/post/editor/post-editor';
import PostEditorDialog from './components/post/editor/post-editor-dialog';
import MobileBar from './components/side-bar/mobile-bar';
import SideBar from './components/side-bar/side-bar';
import { usePostDraft } from './hooks/use-post-draft';

export const loader = async (args: LoaderFunctionArgs) => {
  return defaultLoader(args);
};

export const meta: MetaFunction<typeof loader> = ({ data }) => {
  const { postDetails } = data;
  if (!postDetails || !postDetails.post) return [];
  const { post } = postDetails;
  let description = post.previewText ? normalizeMetaText(post.previewText) : '';
  if (description.startsWith(post.title)) {
    description = description.substring(post.title.length).trim();
  }
  const title = post.title
    ? normalizeMetaText(post.title).substring(0, 60)
    : `${post.author.displayName}: ${description.substring(0, 60)}`;
  const canonicalUrl = `https://www.boutlet.io${getPostPath(post)}`;
  return [
    { title },
    {
      tagName: 'link',
      rel: 'canonical',
      href: canonicalUrl,
    },
    {
      property: 'og:url',
      content: canonicalUrl,
    },
    {
      property: 'og:title',
      content: title,
    },
    {
      property: 'og:description',
      content: description,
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
      property: 'og:locale',
      content: post.lang,
    },
    {
      property: 'og:type',
      content: 'website',
    },
    {
      property: 'twitter:card',
      content: post.thumbnailFile?.renderCache?.original?.url
        ? 'summary_large_image'
        : 'summary',
    },
    {
      property: 'twitter:site',
      content: '@boutlet',
    },
    {
      property: 'twitter:title',
      content: title,
    },
    {
      property: 'twitter:description',
      content: description,
    },
    {
      property: 'twitter:image',
      content:
        (post.thumbnailFile?.renderCache?.imageVariants?.large?.url ??
          post.thumbnailFile?.renderCache?.imageVariants?.medium?.url ??
          post.thumbnailFile?.renderCache?.original?.url) ||
        'https://cdn.boutlet.io/images/medium/logo-thumbnail.png',
    },
  ];
};

export default function DefaultLayout() {
  const sideBar = useSideBar();
  const {
    tab,
    width: storedWidth,
    position,
    toggleTabChange,
    // handleTabChange,
    handlePositionChange,
    handleWidthChange,
    writePostOpen,
    setWritePostOpen,
    editPostOpen,
    setEditPostOpen,
    editPostData,
    setEditPostData,
    channelOpen,
    setChannelOpen,
    bookmarkOpen,
    setBookmarkOpen,
  } = sideBar;
  const { containerRef, isResizing, width, handleMouseDown } = useResizable(storedWidth, {
    min: MIN_PANEL_WIDTH,
    max: MAX_PANEL_WIDTH,
    position,
  });
  useShortcuts(sideBar);
  useEffect(() => {
    if (!isResizing && storedWidth !== width) {
      handleWidthChange(width);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isResizing]);

  useStream();
  useNotifications();
  const feedStore = useFeedSideBar();
  const postDraft = usePostDraft();
  const [_, setQueries] = useQueries<{ post?: string }>();
  const isDesktop = useDesktopQuery();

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

  // sideMenu와 on/off 동기화
  const {
    setWritePostOpen: setWritePostOpenSideMenu,
    setEditPostOpen: setEditPostOpenSideMenu,
  } = useSideMenuStore();
  useEffect(() => {
    if (!writePostOpen) {
      setWritePostOpenSideMenu(false);
    }
    if (!editPostOpen) {
      setEditPostOpenSideMenu(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [writePostOpen, editPostOpen]);

  const jsonLd = buildDefaultJsonLd();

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
      <Header />
      <div
        ref={containerRef}
        className={cn(
          'relative flex min-h-[calc(100dvh-var(--header-m-h))] w-full t:min-h-[calc(100vh-var(--header-t-h))] d:min-h-[calc(100vh-var(--header-d-h))]',
          position === SideBarPosition.LEFT ? 'flex-row-reverse' : 'flex-row',
        )}
      >
        <main className="max-w-dvw grow pb-20 d:pb-0">
          <Outlet />
        </main>
        {!isDesktop ? (
          <MobileBar tab={tab} onTabChange={toggleTabChange} />
        ) : (
          <SideBar
            tab={tab}
            position={position}
            onTabChange={toggleTabChange}
            onPositionChange={handlePositionChange}
            panelWidth={width}
            isResizing={isResizing}
            onResize={handleMouseDown}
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
            onPublish={(postId) => {
              postDraft.setDraft(null);
              postDraft.setFilesById({});
              postDraft.setLinkPreviewsById({});
              postDraft.setPaywallsByKey({});
              postDraft.setAttachments([]);
              setWritePostOpen(false);
              if (tab !== SideBarTab.FEED || feedStore.post) {
                setQueries(() => {
                  const params = new URLSearchParams(window.location.search);
                  params.set('post', postId);
                  return params;
                });
              }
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
        <ChannelDialog open={channelOpen} onOpenChange={setChannelOpen} />

        {/* 북마크 시트 */}
        <BookmarkSheet open={bookmarkOpen} onOpenChange={setBookmarkOpen} />
      </div>
    </>
  );
}
