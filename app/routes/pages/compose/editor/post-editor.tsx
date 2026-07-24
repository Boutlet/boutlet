import '@crispy43/blocknote-mantine/style.css';
import './styles/block-note.css';

import {
  BlockNoteSchema,
  createHeadingBlockSpec,
  defaultBlockSpecs,
  defaultInlineContentSpecs,
  defaultStyleSpecs,
} from '@crispy43/blocknote-core';
import { filterSuggestionItems } from '@crispy43/blocknote-core/extensions';
import { BlockNoteView } from '@crispy43/blocknote-mantine';
import {
  BasicTextStyleButton,
  BlockTypeSelect,
  ColorStyleButton,
  CreateLinkButton,
  DragHandleMenu,
  FileCaptionButton,
  FilePanelController,
  FileReplaceButton,
  FormattingToolbar,
  FormattingToolbarController,
  getDefaultReactSlashMenuItems,
  RemoveBlockItem,
  SideMenu,
  SideMenuController,
  SuggestionMenuController,
  TextAlignButton,
  useCreateBlockNote,
  useEditorChange,
} from '@crispy43/blocknote-react';
import { ChevronDownIcon, Loader, XIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { LuRefreshCw } from 'react-icons/lu';

import { PayableToken } from '~/common/config';
import { Network } from '~/common/network';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { useLanguage } from '~/hooks/use-language';
import { useTheme } from '~/hooks/use-theme';
import { useToast } from '~/hooks/use-toast';
import { publishPost, savePost, savePostDraft } from '~/lib/api/posts/post.api';
import type { UpsertPostContentResult } from '~/lib/api/posts/types/post.types';
import { getTimeAgo } from '~/lib/date';
import { cn, debounce, interpolate } from '~/lib/utils';
import LoginForm from '~/routes/layouts/components/header/components/user-form/login-form';
import UserFormDialog from '~/routes/layouts/components/header/components/user-form/user-form-dialog';
import { useFeedStore } from '~/stores/use-feed-store';
import { usePostDraftStore } from '~/stores/use-post-draft-store';

import useComposeLoaderData from '../hooks/use-compose-loader-data';
import AccessModeDialog from './components/access-mode/access-mode-dialog';
import CancelEditPostAlert from './components/cancel-edit-post-alert';
import ChannelSheet from './components/channel-sheet/channel-sheet';
import { CodeBlockSpec } from './components/code/code-block';
import DeletePostDraftAlert from './components/delete-post-draft-alert';
import { LinkPreviewBlockSpec } from './components/link-preview/link-preview-block';
import { Mention } from './components/mention';
import { MentionSuggestionMenu } from './components/mention-suggestion-menu';
import NoChannelAlert from './components/no-channel-alert';
import { PaywallBlockSpec } from './components/paywall/paywall-block';
import { insertPaywallItem } from './components/paywall/paywall-item';
import UploadFilePanel from './components/upload-file-panel';
import { useImageUpload } from './hooks/use-image-upload';
import { useLinkPreviewAutodetect } from './hooks/use-link-preview-autodetect';
import { usePostMentionItems } from './hooks/use-post-mention-items';
import { useVideoUpload } from './hooks/use-video-upload';
import { enDictionary, jaDictionary, koDictionary } from './locales/dictionaries';
import { useAccessModeStore } from './stores/use-access-mode-store';
import type { PostEditorInitialValue } from './types/post-editor.types';
import { findPendingMediaBlock, getInitialEditorBlocks } from './utils/post-editor-utils';
import { isImageFile, isVideoFile } from './utils/upload-utils';

function createPremiumOptionId() {
  return `pwo_${crypto.randomUUID().replace(/-/g, '')}`;
}

// * BlockNote 스키마 설정
const {
  audio,
  file,
  codeBlock,
  toggleListItem,
  checkListItem,
  // 필요 없으면 더 빼기
  ...remainingBlockSpecs
} = defaultBlockSpecs;
const {
  // 필요 없으면 더 빼기
  ...remainingInlineContentSpecs
} = defaultInlineContentSpecs;
const {
  backgroundColor,
  // 필요 없으면 더 빼기
  ...remainingStyleSpecs
} = defaultStyleSpecs;

interface Props {
  initialValue?: PostEditorInitialValue | null;
  className?: string;
  autoSave?: boolean;
  editMode?: boolean;
  onSaved?: (result: UpsertPostContentResult) => void;
  onDelete?: () => void;
  onPublish?: (postId: string) => void;
  onClose?: () => void;
}

export default function PostEditor({
  initialValue,
  className,
  autoSave = true,
  editMode = false,
  onSaved,
  onDelete,
  onPublish,
  onClose,
}: Props) {
  const { t, user } = useComposeLoaderData();
  const [language] = useLanguage();
  const [theme] = useTheme();
  const [loginOpen, setLoginOpen] = useState(false);

  const schema = BlockNoteSchema.create({
    blockSpecs: {
      ...remainingBlockSpecs,
      // heading만 다시 덮어서 토글 기능 OFF
      heading: createHeadingBlockSpec({
        allowToggleHeadings: false,
        levels: [1, 2, 3, 4, 5, 6],
      }),
      codeBlock: CodeBlockSpec(theme),
      paywall: PaywallBlockSpec(),
      linkPreview: LinkPreviewBlockSpec(),
    },
    inlineContentSpecs: {
      ...remainingInlineContentSpecs,
      mention: Mention, // 커스텀 멘션
    },
    styleSpecs: {
      ...remainingStyleSpecs,
    },
  });

  const initialBlocks = useMemo(
    () => getInitialEditorBlocks(initialValue),
    [initialValue],
  );

  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(
    initialValue?.updatedAt || null,
  );
  const editorRef = useRef<any>(null);

  // 파일 업로드 함수
  const { uploadFile: uploadImageFile, isProcessing: isImageProcessing } =
    useImageUpload();
  const { uploadFile: uploadVideoFile, isProcessing: isVideoProcessing } =
    useVideoUpload();
  const isProcessing = isImageProcessing || isVideoProcessing;
  const toast = useToast();

  // BlockNote 에디터 인스턴스 생성
  const editor = useCreateBlockNote({
    initialContent: initialBlocks as any,
    schema,
    uploadFile: async (file) => {
      if (!user) {
        setLoginOpen(true);
        return null;
      }

      const isVideo = isVideoFile(file);
      const isImage = isImageFile(file);
      if (!isVideo && !isImage) {
        toast.add({
          title: `Unsupported file type: ${file.type}`,
          type: 'error',
        });
        return null;
      }

      const pending = findPendingMediaBlock(editor, file.name);
      const videoParams = pending?.paywallKey
        ? { purpose: 'paywall_block_video' as const, paywallKey: pending.paywallKey }
        : { purpose: 'post_block_video' as const };

      const result = isVideo
        ? await uploadVideoFile(file, videoParams)
        : await uploadImageFile(file);

      const fileName = file.name;
      editor.forEachBlock((block) => {
        if (
          (block.type === 'image' || block.type === 'video') &&
          block.props.name === fileName &&
          block.props.url === ''
        ) {
          flushSync(() => {
            editor.updateBlock(block, {
              props: {
                ...block.props,
                textAlignment: 'center',
                url: result,
              },
            });
          });
          return false;
        }
        return true;
      });
      return result;
    },
    dictionary:
      language === 'ko' ? koDictionary : language === 'ja' ? jaDictionary : enDictionary,
  });
  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);
  useEffect(() => {
    setLastSavedAt(initialValue?.updatedAt || null);
  }, [initialValue?.updatedAt]);

  // 멘션 아이템 가져오는 훅
  const getMentionItems = usePostMentionItems({
    editor,
    minLength: 1,
    limit: 10,
    debounceMs: 180,
  });

  // isProcessing이 바뀌는 시점
  const isProcessingRef = useRef(false);
  useEffect(() => {
    isProcessingRef.current = isProcessing;
  }, [isProcessing]);

  useLinkPreviewAutodetect({
    editor,
    enabled: !!user,
    isBlocked: () => isProcessingRef.current,
  });

  // * 접근 모드 선택
  const accessModeStore = useAccessModeStore();
  const [isAccessModeInitialized, setIsAccessModeInitialized] = useState(false);
  const [premiumOptionId] = useState(
    () =>
      initialValue?.premiumPaywall?.options.find((option) => option.isDefault)?.id ??
      initialValue?.premiumPaywall?.options[0]?.id ??
      createPremiumOptionId(),
  );
  useEffect(() => {
    const premiumOption =
      initialValue?.premiumPaywall?.options.find((option) => option.isDefault) ??
      initialValue?.premiumPaywall?.options[0];
    const parsedPrice = Number(premiumOption?.priceDisplay);

    accessModeStore.initialize({
      accessMode: initialValue?.accessMode === 'PREMIUM' ? 'PREMIUM' : 'FREE',
      network: (premiumOption?.network as Network | undefined) ?? Network.GIWA_SEPOLIA,
      price:
        premiumOption && Number.isFinite(parsedPrice) && parsedPrice >= 0.001
          ? parsedPrice
          : null,
      token:
        (premiumOption?.tokenSymbol as PayableToken | undefined) ?? PayableToken.T_USDC,
    });
    setIsAccessModeInitialized(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialValue?.postId]);

  // * 채널 선택
  const [channelOpen, setChannelOpen] = useState(false);
  const { channel, setChannel } = usePostDraftStore();

  // * 포스트 초안 저장
  const [isEdited, setIsEdited] = useState(false);
  const saveDraftInternal = useCallback(async () => {
    if (!editorRef.current || isProcessingRef.current || !user) return;

    const { accessMode, network, price, token } = accessModeStore;
    if (
      accessMode === 'PREMIUM' &&
      (price === null || !Number.isFinite(price) || price < 0.001)
    ) {
      return;
    }

    setIsSaving(true);
    try {
      const response = await savePostDraft({
        channelId: channel?.id ?? undefined,
        postId: initialValue?.postId ?? undefined,
        accessMode,
        ...(accessMode === 'PREMIUM' && {
          premiumPaywall: {
            options: [
              {
                id: premiumOptionId,
                network,
                token,
                price: String(price),
                isDefault: 'true',
              },
            ],
          },
        }),
        editorDocument: editorRef.current.document,
      });
      if (response.ok === false) {
        console.error(response.data?.error?.message || 'Failed to save post draft');
        return;
      }
      setLastSavedAt(response.data.post.updatedAt);
      onSaved?.(response.data);
    } catch (error) {
      console.error('Post draft save failed:', error);
    } finally {
      setIsSaving(false);
    }
  }, [initialValue?.postId, onSaved, user, channel, accessModeStore, premiumOptionId]);

  // isProcessing이 true인 동안은 저장 요청을 보내지 않고, false로 바뀌는 시점에 한 번 저장하도록
  const uploadProcess = useRef(false);
  useEffect(() => {
    if (!isProcessing && uploadProcess.current) {
      uploadProcess.current = false;
      if (autoSave) {
        void saveDraftInternal();
      }
    } else if (isProcessing) {
      uploadProcess.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isProcessing, saveDraftInternal]);

  // 자동 저장 디바운스: 입력이 멈춘 후 900ms 뒤에 저장
  const debouncedSave = useMemo(
    () =>
      debounce(() => {
        if (isProcessingRef.current) return;
        saveDraftInternal();
      }, 900),
    [saveDraftInternal],
  );
  useEditorChange(() => {
    setIsEdited(true);
    if (!autoSave) return;
    debouncedSave();
  }, editor);
  // 채널 및 접근 모드 변경 시 초안 저장
  useEffect(() => {
    if (!isAccessModeInitialized || editMode || isFetching) return;
    saveDraftInternal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    editMode,
    isAccessModeInitialized,
    channel,
    accessModeStore.accessMode,
    accessModeStore.network,
    accessModeStore.price,
    accessModeStore.token,
  ]);

  // 초안 삭제
  const [deleteDraftOpen, setDeleteDraftOpen] = useState(false);
  const resetEditor = () => {
    if (!user) {
      return setLoginOpen(true);
    }
    editor.removeBlocks(editor.document.map((b) => b.id));
    setLastSavedAt(null);
    onDelete?.();
  };

  // 수정모드 취소
  const [cancelEditOpen, setCancelEditOpen] = useState(false);

  // 채널 없이 게시시 알림
  const [noChannelOpen, setNoChannelOpen] = useState(false);

  const feedStore = useFeedStore();

  // * 포스트 게시
  const [isFetching, setIsFetching] = useState(false);
  const publish = debounce(async () => {
    if (!user) {
      return setLoginOpen(true);
    }
    if (isFetching || uploadProcess.current || isSaving) return;
    setIsFetching(true);
    try {
      const response = await publishPost({
        postId: initialValue.postId!,
        channelId: channel?.id ?? undefined,
      });
      if (response.ok === false) {
        const errorMessage = response.data.error?.message || 'Failed to publish post';
        console.error(errorMessage);
        toast.add({
          title: errorMessage,
          type: 'error',
        });
        return;
      }
      // 낙관적 업데이트
      if (response.data.post) {
        feedStore.prependPostEverywhere(response.data.post);
        if (response.data.filesById) {
          feedStore.addFilesById(response.data.filesById);
        }
        if (response.data.codeHtmlsById) {
          feedStore.addCodeHtmlsById(response.data.codeHtmlsById);
          feedStore.addCodeHtmlsByPostId({
            [response.data.post.id]: response.data.codeHtmlsById,
          });
        }
        if (response.data.paywallsByKey) {
          feedStore.addPaywallsByPostId({
            [response.data.post.id]: response.data.paywallsByKey,
          });
        }
      }
      setChannel(null);
      onPublish?.(response.data.post?.id);

      toast.add({
        title: t.sideBar.feed.post.postPublished,
        ...(response.data.post?.type === 'ARTICLE' && {
          description: t.sideBar.feed.post.articlePublishedDescription,
        }),
        type: 'success',
      });
      if (!noChannelOpen) {
        setChannelOpen(false);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setTimeout(() => {
        setIsFetching(false);
      }, 300);
    }
  }, 300);
  const handlePublish = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return setLoginOpen(true);
    if (!initialValue?.postId) return;
    if (!channel) {
      setNoChannelOpen(true);
      return;
    }
    publish();
  };

  // * 포스트 수정 저장
  const handleSave = debounce(async () => {
    if (!user) {
      return setLoginOpen(true);
    }
    if (isFetching || uploadProcess.current || isSaving || !initialValue?.postId) return;
    setIsFetching(true);
    try {
      const response = await savePost({
        channelId: channel?.id ?? undefined,
        postId: initialValue.postId,
        editorDocument: editorRef.current.document,
      });
      if (response.ok === false) {
        const errorMessage = response.data.error?.message || 'Failed to save post';
        console.error(errorMessage);
        toast.add({
          title: errorMessage,
          type: 'error',
        });
        return;
      }
      setLastSavedAt(response.data.post.updatedAt);
      // 낙관적 업데이트
      if (response.data.post) {
        feedStore.updatePostsEverywhere([response.data.post]);
        feedStore.upsertChannelFeedPost(response.data.post);
        if (response.data.filesById) {
          feedStore.addFilesById(response.data.filesById);
        }
        if (response.data.codeHtmlsById) {
          feedStore.addCodeHtmlsByPostId({
            [response.data.post.id]: response.data.codeHtmlsById,
          });
        }
        if (response.data.paywallsByKey) {
          feedStore.addPaywallsByPostId({
            [response.data.post.id]: response.data.paywallsByKey,
          });
        }
        // 현재 보고 있는 포스트가 수정된 포스트라면 상세 정보도 업데이트
        if (feedStore.post?.id === response.data.post.id) {
          feedStore.setPost(response.data.post);
          if (response.data.codeHtmlsById) {
            feedStore.setCodeHtmlsById(response.data.codeHtmlsById);
          }
          if (response.data.paywallsByKey) {
            feedStore.setPaywallsByKey(response.data.paywallsByKey);
          }
        }
      }
      onSaved?.(response.data);
      toast.add({
        title: t.sideBar.feed.post.postUpdated,
        type: 'success',
      });
    } catch (error) {
      console.error(error);
    } finally {
      setIsFetching(false);
    }
  }, 300);

  // 색상 메뉴 빠진 드래그 핸들 메뉴
  function CustomDragHandleMenu() {
    return (
      <DragHandleMenu>
        <RemoveBlockItem>{t.words.delete}</RemoveBlockItem>
      </DragHandleMenu>
    );
  }

  // ? Debug
  useEffect(() => {
    // console.log('initialValue', initialValue);
  }, [initialValue]);

  return (
    <div className={cn('flex w-full max-w-full min-w-0 flex-col', className)}>
      {/* 에디터 헤더 — #root 페이지 스크롤 기준 sticky (사이트 헤더 아래) */}
      <div
        className={cn(
          'z-10 flex flex-col items-start justify-between gap-2 border-b bg-background-home px-4 py-3 t:flex-row t:items-center t:gap-3 d:sticky d:top-0 d:border-r d:border-l',
        )}
      >
        <div className="flex items-center gap-2.5">
          {!user && (
            <span className="hidden text-sm text-muted-foreground t:inline">
              {t.sideBar.feed.post.loginToSave}
            </span>
          )}
          {user && !editMode && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {isSaving ? (
                <Loader className="size-3 animate-spin" />
              ) : (
                <LuRefreshCw className="size-3" />
              )}
              {lastSavedAt ? (
                <p>
                  <span className="mr-1">{t.sideBar.feed.post.draftSaved}</span>
                  <time>{getTimeAgo(lastSavedAt, language)}</time>
                </p>
              ) : (
                <span className="hidden t:inline">{t.sideBar.feed.post.autoSave}</span>
              )}
            </div>
          )}
          {user && editMode && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <time className="hidden t:inline">
                {interpolate(t.sideBar.feed.post.lastSaved, {
                  time: new Date(lastSavedAt).toLocaleString(),
                })}
              </time>
            </div>
          )}
          {user && autoSave && lastSavedAt && (
            <Button
              variant="ghost"
              size="sm"
              className="text-[12px] t:text-[13px]"
              onClick={() => setDeleteDraftOpen(true)}
            >
              {t.words.delete}
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {editMode && (
            <Button
              variant="outline"
              className="px-2.5 text-[13px] t:px-3 t:text-[15px]"
              onClick={() => {
                if (isEdited) {
                  setCancelEditOpen(true);
                } else {
                  onClose?.();
                }
              }}
            >
              {t.words.cancel}
            </Button>
          )}
          {/* 채널 선택 버튼 */}
          {user && !editMode && (
            <Button
              variant="outline"
              className="px-2.5 text-[13px] t:px-3.5 t:text-[15px]"
              onClick={() => {
                accessModeStore.setOpen(true);
              }}
            >
              {accessModeStore.accessMode === 'FREE'
                ? t.accessMode.standard
                : t.accessMode.premium}
              <ChevronDownIcon className="size-4 opacity-50" />
            </Button>
          )}
          {/* 채널 선택 버튼 */}
          {user && !editMode && !channel && (
            <Button
              variant="outline"
              className="px-2.5 text-[13px] t:px-3.5 t:text-[15px]"
              onClick={() => {
                setChannelOpen(true);
              }}
            >
              {t.sideBar.feed.post.channelSheet.title}
              <ChevronDownIcon className="size-4 opacity-50" />
            </Button>
          )}
          {user && !editMode && channel && (
            <Button
              variant="outline"
              className="gap-0 truncate pr-0.5 pl-1.5 text-[12px] t:pr-1.5 t:pl-2.5 t:text-[14px]"
              onClick={() => {
                setChannelOpen(true);
              }}
            >
              {channel.currentAvatar?.renderCache && (
                <Avatar
                  src={
                    channel.currentAvatar?.renderCache?.derivatives?.sm?.url ||
                    channel.currentAvatar?.renderCache?.original?.url
                  }
                  fallback={
                    channel.currentAvatar?.renderCache?.original?.blurhash ? (
                      <AvatarBlurhash
                        hash={channel.currentAvatar.renderCache.original.blurhash}
                      />
                    ) : (
                      channel.name.substring(0, 2)
                    )
                  }
                  className="mr-1 size-5 rounded-md text-[9px] t:mr-1.5 t:size-5.5 t:text-[12px]"
                />
              )}
              <p className="max-w-12.5 truncate overflow-hidden tracking-tighter whitespace-nowrap t:max-w-32.5 t:tracking-tight">
                {channel.i18n?.name?.[language] || channel.name}
              </p>
              <Button
                variant="ghost"
                size="icon-xs-fit"
                onClick={(e) => {
                  e.stopPropagation();
                  setChannel(null);
                }}
                className="ml-0.5 text-muted-foreground hover:text-foreground t:ml-1"
              >
                <XIcon className="size-3.25" />
              </Button>
            </Button>
          )}

          {/* 게시/저장 버튼 */}
          <Button
            className="px-2.5 text-[13px] t:px-3.5 t:text-[15px]"
            onClick={!editMode ? handlePublish : handleSave}
            disabled={isFetching}
          >
            {isFetching && <Loader className="animate-spin" />}
            {!editMode ? t.sideBar.feed.post.publishPost : t.sideBar.feed.post.savePost}
          </Button>
        </div>
      </div>

      {/* 에디터 바디 — 페이지 스크롤에 맡김 */}
      <div className="w-full min-w-0 px-0 py-3 d:px-1">
        <BlockNoteView
          editor={editor}
          slashMenu={false}
          formattingToolbar={false}
          filePanel={false}
          data-bn-theme
          className="w-full max-w-full min-w-0"
        >
          {/* 슬래시(/) 메뉴 */}
          <SuggestionMenuController
            triggerCharacter="/"
            getItems={async (query) =>
              filterSuggestionItems(
                [
                  ...getDefaultReactSlashMenuItems(editor),
                  insertPaywallItem(editor as any, language),
                ],
                query,
              )
            }
          />
          {/* 멘션(@) 메뉴 */}
          <SuggestionMenuController
            triggerCharacter="@"
            getItems={getMentionItems}
            suggestionMenuComponent={MentionSuggestionMenu}
            onItemClick={(item) => item.onItemClick()}
          />
          <FormattingToolbarController
            formattingToolbar={() => (
              <FormattingToolbar>
                <BlockTypeSelect key="blockTypeSelect" />
                <FileCaptionButton key="fileCaptionButton" />
                <FileReplaceButton key="replaceFileButton" />
                <BasicTextStyleButton basicTextStyle="bold" key="bold" />
                <BasicTextStyleButton basicTextStyle="italic" key="italic" />
                <BasicTextStyleButton basicTextStyle="underline" key="underline" />
                <BasicTextStyleButton basicTextStyle="strike" key="strike" />
                <BasicTextStyleButton basicTextStyle="code" key="code" />
                <TextAlignButton textAlignment="left" key="left" />
                <TextAlignButton textAlignment="center" key="center" />
                <TextAlignButton textAlignment="right" key="right" />
                <ColorStyleButton key="color" />
                <CreateLinkButton key="link" />
              </FormattingToolbar>
            )}
          />
          {/* 사이드 메뉴 */}
          <SideMenuController
            sideMenu={(props) => (
              <SideMenu {...props} dragHandleMenu={CustomDragHandleMenu} />
            )}
          />
          {/* 파일 업로드 패널 */}
          <FilePanelController filePanel={UploadFilePanel} />
        </BlockNoteView>
      </div>

      {/* 초안 삭제 알럿 */}
      <DeletePostDraftAlert
        open={deleteDraftOpen}
        onOpenChange={setDeleteDraftOpen}
        postId={initialValue?.postId}
        onRemove={resetEditor}
      />

      {/* 수정 취소 알럿 */}
      <CancelEditPostAlert
        open={cancelEditOpen}
        onOpenChange={setCancelEditOpen}
        onCancel={() => {
          resetEditor();
          setCancelEditOpen(false);
          onClose?.();
        }}
      />

      {/* 채널 없음 알럿 */}
      <NoChannelAlert
        open={noChannelOpen}
        onOpenChange={setNoChannelOpen}
        isFetching={isFetching}
        onPublish={() => {
          publish();
        }}
      />

      {/* 접근 모드 다이얼로그 */}
      <AccessModeDialog
        open={accessModeStore.open}
        onOpenChange={accessModeStore.setOpen}
      />

      {/* 채널 선택 다이얼로그 */}
      <ChannelSheet open={channelOpen} onOpenChange={setChannelOpen} />

      {/* 채널 다이얼로그 전용 로그인 다이얼로그 */}
      <UserFormDialog open={loginOpen} onOpenChange={setLoginOpen}>
        <LoginForm />
      </UserFormDialog>
    </div>
  );
}
