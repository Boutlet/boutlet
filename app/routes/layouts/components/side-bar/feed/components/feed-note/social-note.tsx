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
import { LuRefreshCw } from 'react-icons/lu';

import { Button } from '~/components/ui/button';
import { useBlockNoteImageUpload } from '~/hooks/use-bn-upload.ts/use-bn-image-upload';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import { useLanguage } from '~/hooks/use-language';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { blockNoteToSocialStructure } from '~/lib/social-note/format-bn-block';
import { socialStructureToBlockNote } from '~/lib/social-note/format-social-block';
import type { BNBlock } from '~/lib/social-note/types/bn-block';
import { cn, debounce, fetchJson } from '~/lib/utils';
import type { action } from '~/routes/apis/socials/social-draft';
import { useFeedStore } from '~/stores/use-feed-store';

import { Mention } from './components/mention/mention';
import { MentionSuggestionMenu } from './components/mention/mention-suggestion-menu';
import { PaywallBlockSpec } from './components/paywall/paywall-block';
import { insertPaywallItem } from './components/paywall/paywall-item';
import SocialDraftRemoveAlert from './components/social-draft-remove-alert';
import { useMentionGetItems } from './hooks/use-mention-get-items';
import { isInsidePaywall } from './lib/note-utils';
import { enDictionary, jaDictionary, koDictionary } from './locales/dictionaries';

// * BlockNote 스키마 설정
const {
  video,
  audio,
  file,
  table,
  codeBlock,
  toggleListItem,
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
    // codeBlock: createCodeBlockSpec(codeBlockOptions),
    // 페이월 블록
    paywall: PaywallBlockSpec(),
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
  className?: string;
  isOpen: boolean;
  close: () => void;
}

export default function SocialNote({ className, isOpen, close }: Props) {
  const { t, awsCfDomainUrl } = useRootLoaderData();
  const [isClient, setIsClient] = useState(false);
  const [language] = useLanguage();
  const { socialDraft, setSocialDraft, draftPaywallContents, setDraftPaywallContents } =
    useFeedStore();
  const editorRef = useRef<any>(null);

  // SSR 회피
  useEffect(() => setIsClient(true), []);

  // 초기 문서 블록 세팅
  const initialBnBlocks = useMemo(() => {
    const structure = socialDraft?.structure;
    // 비어있으면 paragraph 하나 기본 생성
    if (!structure?.blocks?.length) {
      return [
        {
          id: crypto.randomUUID(),
          type: 'paragraph',
          props: {},
          content: [{ type: 'text', text: '' }],
          children: [],
        },
      ];
    }
    return socialStructureToBlockNote(structure as any, draftPaywallContents as any);
  }, [socialDraft, draftPaywallContents]);

  // 파일 업로드 함수
  const { uploadFile, isProcessing } = useBlockNoteImageUpload({
    s3DomainUrl: awsCfDomainUrl,
    getIsProtected: () => isInsidePaywall(editorRef.current),
  });

  // BlockNote editor 생성
  const editor = useCreateBlockNote({
    initialContent: initialBnBlocks as any, // BlockNote 타입이 더 엄격하면 맞춰주면 됨
    schema,
    uploadFile,
    dictionary:
      language === 'ko' ? koDictionary : language === 'ja' ? jaDictionary : enDictionary,
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  const getMentionItems = useMentionGetItems({
    editor,
    minLength: 1,
    limit: 10,
    debounceMs: 200,
  });

  const isProcessingRef = useRef(false);
  const languageRef = useRef(language);
  useEffect(() => {
    isProcessingRef.current = isProcessing;
  }, [isProcessing]);
  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  // 초안 저장
  // const { fetcher, isLoading } = useEasyFetcher<typeof action>((data) => {
  //   if (data.message) console.error(data.message);
  //   if (data.items && data.items.length > 0) {
  //     setLastUpdatedAt(new Date(data.items[0].updatedAt));
  //   }
  // });
  const [isLoading, setIsLoading] = useState(false);
  const fetchSocialSave = async (payload: any) => {
    try {
      setIsLoading(true);
      const res = await fetchJson('/social/save', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.items && res.items.length > 0) {
        setSocialDraft(res.items[0]);
        if (res.paywallContents) {
          setDraftPaywallContents(res.paywallContents);
        }
      } else if (res.message) {
        console.error(res.message);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };
  const saveSocial = useCallback(
    async (nextBlocks: BNBlock[]) => {
      if (isProcessingRef.current) return;
      const { structure, paywallContents } = blockNoteToSocialStructure(nextBlocks);
      const payload = {
        structure,
        paywallContents,
        lang: languageRef.current,
        ...(socialDraft?.id && { socialId: socialDraft.id }), // 새 초안일 때만 제목 빈값 포함
      };
      fetchSocialSave(payload);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [socialDraft?.id],
  );
  const handleSaveSocial = useMemo(
    () =>
      debounce(() => {
        if (isProcessingRef.current) return;
        const blocks = editorRef.current?.document as unknown as BNBlock[];
        if (!blocks) return;
        saveSocial(blocks);
      }, 1_000),

    [saveSocial],
  );
  useEditorChange(() => {
    handleSaveSocial();
  }, editor);

  // 이미지 업로드 완료시 자동 저장
  const uploadProcess = useRef(false);
  useEffect(() => {
    if (!isProcessing && uploadProcess.current) {
      uploadProcess.current = false;
      const blocks = editor.document as unknown as BNBlock[];
      saveSocial(blocks);
    } else if (isProcessing) {
      uploadProcess.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isProcessing]);

  // 초안 삭제
  const [removeDraftOpen, setRemoveDraftOpen] = useState(false);
  const resetEditor = () => {
    editor.removeBlocks(editor.document.map((b) => b.id));
    setSocialDraft(null);
    setDraftPaywallContents(null);
  };

  // 초안 게시
  const toast = useToast();
  const { isLoading: isPublishing } = useEasyFetcher<typeof action>((data) => {
    if ('error' in data) {
      console.error(data.error.message);
      toast.add({
        title: data.error.message,
        type: 'error',
      });
      return;
    }
    if (data.items && data.items.length > 0) {
      resetEditor();
      close();
      toast.add({
        title: 'Post published successfully',
        type: 'success',
      });
    }
  });
  const publishSocial = async () => {
    // publishFetcher.submit(null, {
    //   action: `/api/socials/drafts/${socialDraft.id}`,
    //   method: 'POST',
    //   encType: 'application/json',
    // });
    await fetchJson(`/api/socials/drafts/${socialDraft.id}`, {
      method: 'POST',
    });
  };
  const handlePublishSocial = debounce(() => {
    publishSocial();
  }, 300);

  // 에디터 포커스 관리
  const isDesktop = useDesktopQuery();
  const focusEditor = () => {
    if (editor.isFocused()) return;
    setTimeout(() => {
      editor.focus();
    }, 100);
  };
  useEffect(() => {
    if (isOpen && isDesktop) {
      focusEditor();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isDesktop]);

  if (!isClient) {
    // SSR 시 placeholder
    return <div className="p-4 text-sm opacity-70">Loading editor…</div>;
  }
  return (
    <div className={cn('relative flex flex-col items-center overflow-auto', className)}>
      <div className="fixed z-10 flex h-14 w-[calc(100%-1rem)] items-center justify-between gap-3 border-b bg-popover px-4">
        <div className="flex items-center gap-2.5">
          <div className="text-[13px] text-muted-foreground/80">
            <div className="flex items-center gap-2">
              {isLoading ? (
                <Loader className="size-3 animate-spin" />
              ) : (
                <LuRefreshCw className="size-3" />
              )}
              {socialDraft?.updatedAt ? (
                <span className="hidden t:inline">
                  {new Date(socialDraft.updatedAt).toLocaleString()}
                </span>
              ) : (
                <span className="hidden t:inline">{t.sideBar.feed.post.autoSave}</span>
              )}
            </div>
          </div>
          {socialDraft && (
            <Button
              variant="ghost"
              size="sm"
              className="text-[13px]"
              onClick={() => setRemoveDraftOpen(true)}
            >
              {t.words.delete}
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" className="px-4 text-[15px]" onClick={close}>
            {t.words.closeWindow}
          </Button>
          <Button
            className="px-4 text-[15px]"
            onClick={handlePublishSocial}
            disabled={isPublishing}
          >
            {isPublishing && <Loader className="animate-spin" />}
            {t.sideBar.feed.post.publishPost}
          </Button>
        </div>
      </div>

      <div className="scroll-stable w-full overflow-auto pt-17 pr-1 pb-10 pl-1 t:pr-2 t:pl-4">
        <BlockNoteView editor={editor} slashMenu={false} data-bn-theme>
          {/* 슬래시 메뉴 */}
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
        </BlockNoteView>
      </div>

      <SocialDraftRemoveAlert
        open={removeDraftOpen}
        onOpenChange={setRemoveDraftOpen}
        socialId={socialDraft?.id}
        onRemove={resetEditor}
      />
    </div>
  );
}
