import '@blocknote/mantine/style.css';
import './styles/block-note.css';

import {
  BlockNoteSchema,
  createHeadingBlockSpec,
  defaultBlockSpecs,
  defaultInlineContentSpecs,
  defaultStyleSpecs,
} from '@blocknote/core';
import { filterSuggestionItems } from '@blocknote/core/extensions';
import { BlockNoteView } from '@blocknote/mantine';
import {
  BasicTextStyleButton,
  BlockTypeSelect,
  ColorStyleButton,
  CreateLinkButton,
  FileCaptionButton,
  FileReplaceButton,
  FormattingToolbar,
  FormattingToolbarController,
  getDefaultReactSlashMenuItems,
  SuggestionMenuController,
  TextAlignButton,
  useCreateBlockNote,
  useEditorChange,
} from '@blocknote/react';
import { Loader } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LuRefreshCw } from 'react-icons/lu';

import { Button } from '~/components/ui/button';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { publishPost, savePostDraft } from '~/lib/api/posts/post.api';
import type { UpsertPostContentResult } from '~/lib/api/posts/types/post.types';
import { cn, debounce } from '~/lib/utils';

import DeletePostDraftAlert from './components/delete-post-draft-alert';
import { Mention } from './components/mention';
import { MentionSuggestionMenu } from './components/mention-suggestion-menu';
import { useImageUpload } from './hooks/use-image-upload';
import { usePostMentionItems } from './hooks/use-post-mention-items';
import { enDictionary, jaDictionary, koDictionary } from './locales/dictionaries';
import type { PostEditorInitialValue } from './types/post-editor.types';
import { getInitialEditorBlocks } from './utils/post-editor-utils';

// * BlockNote 스키마 설정
const {
  video,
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

const schema = BlockNoteSchema.create({
  blockSpecs: {
    ...remainingBlockSpecs,
    // heading만 다시 덮어서 토글 기능 OFF
    heading: createHeadingBlockSpec({
      allowToggleHeadings: false,
      levels: [1, 2, 3, 4, 5, 6],
    }),
    // 페이월 블록
    // paywall: PaywallBlockSpec(),
  },
  inlineContentSpecs: {
    ...remainingInlineContentSpecs,
    mention: Mention, // 커스텀 멘션
  },
  styleSpecs: {
    ...remainingStyleSpecs,
  },
});

interface Props {
  initialValue?: PostEditorInitialValue | null;
  className?: string;
  autoSave?: boolean;
  onSaved?: (result: UpsertPostContentResult) => void;
  onDelete?: () => void;
  onPublish?: (postId: string) => void;
  onClose?: () => void;
}

export default function PostEditor({
  initialValue,
  className,
  autoSave = true,
  onSaved,
  onDelete,
  onPublish,
  onClose,
}: Props) {
  const { t, user } = useRootLoaderData();
  const [language] = useLanguage();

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
  const { uploadFile, isProcessing } = useImageUpload();

  // BlockNote 에디터 인스턴스 생성
  const editor = useCreateBlockNote({
    initialContent: initialBlocks as any,
    schema,
    uploadFile,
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

  // isProcessing이 바뀌는 시점에 editor에 알려주기 (예: 업로드 중에는 저장 트리거 막기 위해)
  const isProcessingRef = useRef(false);
  useEffect(() => {
    isProcessingRef.current = isProcessing;
  }, [isProcessing]);

  // 저장 함수: 현재 editor 상태를 서버에 저장
  const saveDraftInternal = useCallback(async () => {
    if (!editorRef.current || isProcessingRef.current) return;
    setIsSaving(true);
    try {
      console.log('editorRef.current.document', editorRef.current.document);
      const response = await savePostDraft({
        postId: initialValue?.postId ?? undefined,
        editorDocument: editorRef.current.document,
      });
      if (response.ok === false) {
        console.error(response.data?.error?.message || 'Failed to save post draft');
        return;
      }
      setLastSavedAt(response.data.updatedAt);
      onSaved?.(response.data);
    } catch (error) {
      console.error('Post draft save failed:', error);
    } finally {
      setIsSaving(false);
    }
  }, [initialValue?.postId, onSaved]);

  // isProcessing이 true인 동안은 저장 요청을 보내지 않고, false로 바뀌는 시점에 한 번 저장하도록
  const uploadProcess = useRef(false);
  useEffect(() => {
    if (!isProcessing && uploadProcess.current) {
      uploadProcess.current = false;
      void saveDraftInternal();
    } else if (isProcessing) {
      uploadProcess.current = true;
    }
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
    if (!autoSave) return;
    debouncedSave();
  }, editor);

  // 초안 삭제
  const [deleteDraftOpen, setDeleteDraftOpen] = useState(false);
  const resetEditor = () => {
    editor.removeBlocks(editor.document.map((b) => b.id));
    setLastSavedAt(null);
    onDelete?.();
  };

  // * 포스트 게시
  const toast = useToast();
  const [isFetching, setIsFetching] = useState(false);
  const publish = debounce(async () => {
    if (isFetching || uploadProcess.current || isSaving) return;
    setIsFetching(true);
    const response = await publishPost(initialValue.postId!);
    if (response.ok === false) {
      const errorMessage = response.data.error.message || 'Failed to publish post';
      console.error(errorMessage);
      toast.add({
        title: errorMessage,
        type: 'error',
      });
      setIsFetching(false);
      return;
    }
    onPublish?.(response.data.postId);
    toast.add({
      title: 'Post published successfully',
      type: 'success',
    });
    setIsFetching(false);
  }, 300);
  const handlePublish = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user || !initialValue?.postId) return;
    publish();
  };

  // ? Debug
  useEffect(() => {
    // console.log('initialValue', initialValue);
  }, [initialValue]);

  return (
    <div className={cn('flex min-h-0 flex-col overflow-hidden', className)}>
      {/* 에디터 헤더 */}
      <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {isSaving ? (
              <Loader className="size-3 animate-spin" />
            ) : (
              <LuRefreshCw className="size-3" />
            )}
            {lastSavedAt ? (
              <span className="hidden t:inline">
                {new Date(lastSavedAt).toLocaleString()}
              </span>
            ) : (
              <span className="hidden t:inline">{t.sideBar.feed.post.autoSave}</span>
            )}
          </div>
          {autoSave && lastSavedAt && (
            <Button
              variant="ghost"
              size="sm"
              className="text-[13px]"
              onClick={() => setDeleteDraftOpen(true)}
            >
              {t.words.delete}
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" className="px-4 text-[15px]" onClick={onClose}>
            {t.words.closeWindow}
          </Button>
          <Button
            className="px-4 text-[15px]"
            onClick={handlePublish}
            disabled={isFetching}
          >
            {isFetching && <Loader className="animate-spin" />}
            {t.sideBar.feed.post.publishPost}
          </Button>
        </div>
      </div>

      {/* 에디터 바디 */}
      <div className="min-h-0 flex-1 overflow-auto px-2 py-3">
        <BlockNoteView
          editor={editor}
          slashMenu={false}
          formattingToolbar={false}
          data-bn-theme
        >
          {/* 슬래시(/) 메뉴 */}
          <SuggestionMenuController
            triggerCharacter="/"
            getItems={async (query) =>
              filterSuggestionItems(getDefaultReactSlashMenuItems(editor), query)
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
                <TextAlignButton textAlignment="left" key="left" />
                <TextAlignButton textAlignment="center" key="center" />
                <TextAlignButton textAlignment="right" key="right" />
                <ColorStyleButton key="color" />
                <CreateLinkButton key="link" />
              </FormattingToolbar>
            )}
          />
        </BlockNoteView>
      </div>

      <DeletePostDraftAlert
        open={deleteDraftOpen}
        onOpenChange={setDeleteDraftOpen}
        postId={initialValue?.postId}
        onRemove={resetEditor}
      />
    </div>
  );
}
