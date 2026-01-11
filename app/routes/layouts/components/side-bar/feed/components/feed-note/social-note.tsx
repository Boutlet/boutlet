import '@blocknote/mantine/style.css';
import './styles/block-note.css';

import {
  BlockNoteSchema,
  createHeadingBlockSpec,
  defaultBlockSpecs,
  defaultInlineContentSpecs,
  defaultStyleSpecs,
} from '@blocknote/core';
import { BlockNoteView } from '@blocknote/mantine';
import {
  SuggestionMenuController,
  useCreateBlockNote,
  useEditorChange,
} from '@blocknote/react';
import { Loader } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { LuRefreshCw } from 'react-icons/lu';

import { Button } from '~/components/ui/button';
import { useBlockNoteImageUpload } from '~/hooks/use-bn-upload.ts/use-bn-image-upload';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import type { ClientSocial } from '~/hooks/use-feed/types/feed';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { blockNoteToSocialStructure } from '~/lib/social-note/format-bn-block';
import { socialStructureToBlockNote } from '~/lib/social-note/format-social-block';
import type { BNBlock } from '~/lib/social-note/types/bn-block';
import { cn, debounce } from '~/lib/utils';
import type { action } from '~/routes/apis/socials/social-list';

import { Mention } from './components/mention';
import { MentionSuggestionMenu } from './components/mention-suggestion-menu';
import { useMentionGetItems } from './hooks/use-mention-get-items';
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
  draft?: ClientSocial;
  className?: string;
  close?: () => void;
}

export default function SocialNote({ draft, className, close }: Props) {
  const { awsS3DomainUrl } = useRootLoaderData();
  const [isClient, setIsClient] = useState(false);
  const [language] = useLanguage();
  const [lastUpdatedAt, setLastUpdatedAt] = useState(draft?.updatedAt || null);

  // SSR 회피
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setIsClient(true), []);

  // 초기 문서 블록 세팅
  const initialBnBlocks = useMemo(() => {
    const structure = draft?.structure;
    // 비어있으면 paragraph 하나 기본 생성
    if (!structure?.blocks?.length) {
      return [
        {
          id: 'init',
          type: 'paragraph',
          props: {},
          content: [{ type: 'text', text: '' }],
          children: [],
        } satisfies BNBlock,
      ];
    }
    return socialStructureToBlockNote(structure);
  }, [draft?.structure]);

  // 파일 업로드 함수
  const { uploadFile } = useBlockNoteImageUpload({
    s3DomainUrl: awsS3DomainUrl,
  });

  // BlockNote editor 생성
  const editor = useCreateBlockNote({
    initialContent: initialBnBlocks as any, // BlockNote 타입이 더 엄격하면 맞춰주면 됨
    schema,
    uploadFile,
    dictionary:
      language === 'ko' ? koDictionary : language === 'ja' ? jaDictionary : enDictionary,
  });

  const getItems = useMentionGetItems({
    editor,
    minLength: 1,
    limit: 10,
    debounceMs: 200,
  });

  // 초안 저장
  const { fetcher, isLoading } = useEasyFetcher<typeof action>((data) => {
    if (data.message) console.error(data.message);
    if (data.items && data.items.length > 0) {
      setLastUpdatedAt(data.items[0].updatedAt);
    }
  });
  const saveSocial = async (nextBlocks: BNBlock[]) => {
    console.log('BN Blocks', nextBlocks);
    const payload = {
      structure: blockNoteToSocialStructure(nextBlocks),
      lang: language,
    };
    console.log('Structure', payload.structure);
    fetcher.submit(payload as any, {
      action: `/api/socials/drafts${draft?.id ? `/${draft.id}` : ''}`,
      method: draft?.id ? 'PUT' : 'POST',
      encType: 'application/json',
    });
  };
  const handleSaveSocial = debounce(() => {
    const blocks = editor.document as unknown as BNBlock[];
    saveSocial(blocks);
  }, 1_000);

  // 초안 삭제
  const { fetcher: removeFetcher, isLoading: isRemoving } = useEasyFetcher<typeof action>(
    (data) => {
      if (data.message) console.error(data.message);
      if (data.items && data.items.length === 0) {
        setLastUpdatedAt(null);
      }
    },
  );
  const removeSocial = async () => {
    if (!draft?.id) return;
    removeFetcher.submit(null, {
      action: `/api/socials/drafts/${draft?.id}`,
      method: 'DELETE',
      encType: 'application/json',
    });
  };
  const handleRemoveSocial = debounce(() => {
    removeSocial();
  }, 1_000);

  useEditorChange(() => {
    handleSaveSocial();
  }, editor);

  if (!isClient) {
    // SSR 시 placeholder
    return <div className="p-4 text-sm opacity-70">Loading editor…</div>;
  }
  return (
    <div className={cn('flex flex-col items-center overflow-auto', className)}>
      <div className="fixed top-0 z-10 flex h-14 w-[calc(100%-1rem)] items-center justify-between gap-3 border-b bg-background px-4">
        <div className="flex items-center gap-2.5">
          <div className="text-[13px] text-muted-foreground/80">
            <div className="flex items-center gap-2">
              {isLoading ? (
                <Loader className="size-3 animate-spin" />
              ) : (
                <LuRefreshCw className="size-3" />
              )}
              {lastUpdatedAt ? (
                <span>{new Date(lastUpdatedAt).toLocaleString()}</span>
              ) : (
                <span>작성 내용은 초안으로 자동 저장됩니다.</span>
              )}
            </div>
          </div>
          {lastUpdatedAt && (
            <Button
              variant="ghost"
              size="sm"
              className="text-[13px]"
              onClick={handleRemoveSocial}
              disabled={isRemoving}
            >
              삭제
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" className="px-4 text-[15px]" onClick={close}>
            닫기
          </Button>
          <Button className="px-4 text-[15px]" onClick={handleSaveSocial}>
            포스트 게시
          </Button>
        </div>
      </div>

      <div className="scroll-stable w-full overflow-auto pt-17 pr-2 pb-10 pl-4">
        <BlockNoteView editor={editor} data-bn-theme>
          {/* 멘션 메뉴 */}
          <SuggestionMenuController
            triggerCharacter="@"
            getItems={getItems}
            suggestionMenuComponent={MentionSuggestionMenu}
            onItemClick={(item) => item.onItemClick()}
          />
        </BlockNoteView>
      </div>
    </div>
  );
}
