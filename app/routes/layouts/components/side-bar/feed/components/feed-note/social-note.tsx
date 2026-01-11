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
import { SuggestionMenuController, useCreateBlockNote } from '@blocknote/react';
import { useEffect, useMemo, useState } from 'react';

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
  onSave?: (post?: ClientSocial) => void;
}

export default function SocialNote({ draft, className, onSave }: Props) {
  const { awsS3DomainUrl } = useRootLoaderData();
  const [isClient, setIsClient] = useState(false);
  const [language] = useLanguage();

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

  // 저장 함수
  const { fetcher, isLoading } = useEasyFetcher<typeof action>((data) => {
    if (data.message) console.error(data.message);
    if (data.items?.length) onSave?.(data.items[0]);
  });
  const saveSocial = async (nextBlocks: BNBlock[]) => {
    console.log('BN Blocks', nextBlocks);
    const payload = {
      structure: blockNoteToSocialStructure(nextBlocks),
      lang: language,
      ...(draft && { socialId: draft?.id }),
    };
    console.log('Structure', payload.structure);
    fetcher.submit(payload as any, {
      action: '/api/socials/draft',
      method: 'POST',
      encType: 'application/json',
    });
  };
  const handleCreateSocial = debounce(() => {
    const blocks = editor.document as unknown as BNBlock[];
    saveSocial(blocks);
  }, 300);

  if (!isClient) {
    // SSR 시 placeholder
    return <div className="p-4 text-sm opacity-70">Loading editor…</div>;
  }
  return (
    <div className={cn('overflow-auto', className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="text-xs opacity-70">test</div>
        <button
          className="rounded-md border px-3 py-1 text-sm"
          onClick={handleCreateSocial}
          disabled={isLoading}
        >
          저장
        </button>
      </div>

      <div className="overflow-auto">
        <BlockNoteView editor={editor} data-bn-theme>
          {/* ✅ 공식 예제처럼 BlockNoteView 내부 children에 메뉴 컨트롤러 추가 */}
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
