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
  getDefaultReactSlashMenuItems,
  SuggestionMenuController,
  useCreateBlockNote,
  useEditorChange,
} from '@blocknote/react';
import { Loader } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '~/components/ui/button';
import { useLanguage } from '~/hooks/use-language';
import { cn, debounce } from '~/lib/utils';

import { Mention } from './components/mention';
import { MentionSuggestionMenu } from './components/mention-suggestion-menu';
import { useImageUpload } from './hooks/use-image-upload';
import { usePostMentionItems } from './hooks/use-post-mention-items';
import { enDictionary, jaDictionary, koDictionary } from './locales/dictionaries';
import type {
  PostEditorInitialValue,
  PostEditorSaveResult,
} from './types/post-editor.types';
import { savePostDraft } from './utils/post-editor-api';
import { getInitialEditorBlocks } from './utils/post-editor-utils';

// * BlockNote 스키마 설정
const {
  video,
  audio,
  file,
  table,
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
  onSaved?: (result: PostEditorSaveResult) => void;
  onClose?: () => void;
}

export default function PostEditor({
  initialValue,
  className,
  autoSave = true,
  onSaved,
  onClose,
}: Props) {
  const [language] = useLanguage();

  const initialBlocks = useMemo(
    () => getInitialEditorBlocks(initialValue),
    [initialValue],
  );

  const editorIdentityKey = useMemo(() => {
    return `${initialValue?.postId ?? 'new'}:${initialValue?.updatedAt ?? 'empty'}`;
  }, [initialValue?.postId, initialValue?.updatedAt]);

  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(
    initialValue?.updatedAt || null,
  );
  const editorRef = useRef<any>(null);

  // 파일 업로드 함수
  const { uploadFile, isProcessing } = useImageUpload();

  // BlockNote 에디터 인스턴스 생성
  const editor = useCreateBlockNote(
    {
      initialContent: initialBlocks as any,
      schema,
      uploadFile,
      dictionary:
        language === 'ko'
          ? koDictionary
          : language === 'ja'
            ? jaDictionary
            : enDictionary,
    },
    [editorIdentityKey],
  );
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
      console.log('document', editorRef.current.document);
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
    () => debounce(() => void saveDraftInternal(), 900),
    [saveDraftInternal],
  );
  useEditorChange(() => {
    if (!autoSave) return;
    debouncedSave();
  }, editor);
  useEffect(() => {
    if (!autoSave) return;
    debouncedSave();
  }, [autoSave, debouncedSave]);

  return (
    <div className={cn('flex min-h-0 flex-col overflow-hidden', className)}>
      <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <div className="text-sm text-muted-foreground">
          {isSaving ? (
            <span className="inline-flex items-center gap-2">
              <Loader className="size-4 animate-spin" />
              Saving…
            </span>
          ) : lastSavedAt ? (
            <span>Saved at {new Date(lastSavedAt).toLocaleString()}</span>
          ) : (
            <span>Draft not saved yet</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => void saveDraftInternal()}
          >
            Save
          </Button>
          {onClose && (
            <Button type="button" variant="ghost" onClick={onClose}>
              Close
            </Button>
          )}
        </div>
      </div>

      {/* <div className="border-b px-4 py-3">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title (optional)"
          className="h-11 border-none px-0 text-xl font-semibold shadow-none focus-visible:ring-0"
          maxLength={300}
        />
      </div> */}

      <div className="min-h-0 flex-1 overflow-auto px-2 py-3">
        <BlockNoteView editor={editor} slashMenu={false} data-bn-theme>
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
        </BlockNoteView>
      </div>
    </div>
  );
}
