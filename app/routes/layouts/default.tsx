import { useEffect, useMemo } from 'react';
import { type LoaderFunctionArgs, type MetaFunction, Outlet } from 'react-router';

import { defaultLoader } from '~/.server/controllers/default.controller';
import { MAX_PANEL_WIDTH, MIN_PANEL_WIDTH } from '~/common/config';
import type { SafePost } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import useAgent from '~/hooks/use-agent/use-agent';
import useAlerts from '~/hooks/use-alerts/use-alerts';
import useFeed from '~/hooks/use-feed/use-feed';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useQueries from '~/hooks/use-queries';
import { useResizable } from '~/hooks/use-resizable';
import useShortcuts from '~/hooks/use-shortcuts';
import useSideBar from '~/hooks/use-side-bar';
import useStream from '~/hooks/use-stream/use-stream';
import { cn } from '~/lib/utils';
import { SideBarPosition, SideBarTab } from '~/stores/use-side-bar-store';

import ChannelDialog from './components/channel/channel-dialog';
import Header from './components/header/header';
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
  const post = postDetails as any as SafePost;
  return postDetails
    ? [
        {
          property: 'og:title',
          content: post.title || post.previewText?.substring(0, 60).trim() || '',
        },
        {
          property: 'og:description',
          content: post.previewText?.substring(0, 160).trim() || '',
        },
        // {
        //   property: 'og:image',
        //   content:
        //     post.thumbnail?.mediumUrl ||
        //     'https://cdn.boutlet.io/images/medium/logo-thumbnail.png',
        // },
        {
          property: 'og:locale',
          content: post.lang,
        },
        {
          property: 'og:type',
          content: 'website',
        },
        // {
        //   property: 'twitter:card',
        //   content: post.thumbnail?.mediumUrl ? 'summary_large_image' : 'summary',
        // },
        {
          property: 'twitter:site',
          content: '@boutlet',
        },
        {
          property: 'twitter:title',
          content: post.title || post.previewText?.substring(0, 60).trim() || '',
        },
        {
          property: 'twitter:description',
          content: post.previewText?.substring(0, 160).trim() || '',
        },
        // {
        //   property: 'twitter:image',
        //   content:
        //     post.thumbnail?.mediumUrl ||
        //     'https://cdn.boutlet.io/images/medium/logo-thumbnail.png',
        // },
      ]
    : [];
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

  useFeed();
  useAgent();
  const alerts = useAlerts();

  // 뒤로가기 컨트롤
  // const [, setQueries] = useQueries();
  // const { open, handleClose } = useDetailsDialogStore();
  // const shouldBlock = useCallback<BlockerFunction>(({ historyAction }) => {
  //   if (historyAction === 'POP') return true;
  // }, []);
  // const blocker = useBlocker(shouldBlock);
  // useEffect(() => {
  //   if (blocker.state === 'blocked') {
  //     if (tab === SideBarTab.FEED && feed.social) {
  //       requestAnimationFrame(() => {
  //         setQueries((params) => {
  //           params.delete('feed');
  //           return params;
  //         });
  //         feed.handleSocialChange(null);
  //       });
  //       blocker.reset();
  //     } else if (open) {
  //       handleClose();
  //       blocker.reset();
  //     } else {
  //       blocker.proceed();
  //     }
  //   }
  //   // eslint-disable-next-line react-hooks/exhaustive-deps
  // }, [blocker]);

  // AI 사용 가이드 알림 메세지
  // const { t, recentlyAiChats } = useRootLoaderData();
  // const toast = useToast();
  // const added = useRef(false);
  // useEffect(() => {
  //   if (recentlyAiChats instanceof Promise) {
  //     recentlyAiChats.then((chats) => {
  //       if (chats.length === 0) {
  //         if (added.current) return;
  //         setTimeout(() => {
  //           const id = toast.add({
  //             title: t.sideBar.ai.firstChat.title,
  //             description: t.sideBar.ai.firstChat.description,
  //             timeout: 60_000,
  //             actionProps: {
  //               children: t.sideBar.ai.firstChat.startChat,
  //               onClick: () => {
  //                 toast.close(id);
  //                 handleTabChange(SideBarTab.AI);
  //               },
  //             },
  //           });
  //         }, 10_000);
  //         added.current = true;
  //       }
  //     });
  //   }
  //   // eslint-disable-next-line react-hooks/exhaustive-deps
  // }, [recentlyAiChats]);

  // * 바울렛 스트림
  useStream();

  // 알림 한번이라도 확인한 경우 모든 알림 읽음 처리
  useEffect(() => {
    if (
      tab === SideBarTab.ALERT &&
      alerts.notifications.length > 0 &&
      alerts.notifications.some((n) => !n.readAt)
    ) {
      alerts.markAll();
    } else {
      alerts.clearNewIds();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const feedStore = useFeed();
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
        paywallsByKey: editPostData.paywallsByKey,
        attachments: editPostData.attachments,
      };
    }
    return null;
  }, [editPostData]);

  return (
    <>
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
          <MobileBar tab={tab} onTabChange={toggleTabChange} alerts={alerts} />
        ) : (
          <SideBar
            tab={tab}
            position={position}
            onTabChange={toggleTabChange}
            onPositionChange={handlePositionChange}
            panelWidth={width}
            isResizing={isResizing}
            onResize={handleMouseDown}
            alerts={alerts}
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
              postDraft.setPaywallsByKey(data.paywallsByKey);
              postDraft.setAttachments(data.attachments);
            }}
            onDelete={() => {
              postDraft.setDraft(null);
              postDraft.setFilesById({});
              postDraft.setPaywallsByKey({});
              postDraft.setAttachments([]);
            }}
            onPublish={(postId) => {
              postDraft.setDraft(null);
              postDraft.setFilesById({});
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
            initialValue={editEditorInitialValue}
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
          className="max-h-[calc(100dvh-2rem)] min-h-155 min-w-full p-0 t:max-h-[calc(100vh-3rem)]! t:min-w-200"
        />
      </div>
    </>
  );
}
