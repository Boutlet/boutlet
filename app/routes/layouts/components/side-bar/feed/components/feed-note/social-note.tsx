import '@blocknote/mantine/style.css';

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

import useEasyFetcher from '~/hooks/use-easy-fetcher';
import { useLanguage } from '~/hooks/use-language';
import { blockNoteToSocialStructure } from '~/lib/social-note/format-bn-block';
import { socialStructureToBlockNote } from '~/lib/social-note/format-social-block';
import type { BNBlock } from '~/lib/social-note/types/bn-block';
import type { SocialDraft } from '~/lib/social-note/types/social-block';
import { cn } from '~/lib/utils';

import { Mention } from './components/mention';
import { MentionSuggestionMenu } from './components/mention-suggestion-menu';
import { useMentionGetItems } from './hooks/use-mention-get-items';

// * BlockNote 스키마 설정
const {
  video,
  audio,
  file,
  table,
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
  draft?: SocialDraft;
  className?: string;
}

export default function SocialNote({ draft, className }: Props) {
  const [isClient, setIsClient] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastSavedAt, _setLastSavedAt] = useState<string | null>(null);
  const [versionHash, _setVersionHash] = useState(draft?.versionHash ?? '');
  const [language] = useLanguage();

  // SSR 회피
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

  // BlockNote editor 생성
  const editor = useCreateBlockNote({
    initialContent: initialBnBlocks as any, // BlockNote 타입이 더 엄격하면 맞춰주면 됨
    schema,
  });

  const getItems = useMentionGetItems({
    editor,
    minLength: 1,
    limit: 10,
    debounceMs: 200,
  });

  // 저장 함수
  const { fetcher, _loading } = useEasyFetcher((data) => console.log(data));
  async function saveNow(nextBlocks: BNBlock[]) {
    setSaving(true);
    try {
      console.log('BN Blocks', nextBlocks);
      const payload = {
        structure: blockNoteToSocialStructure(nextBlocks),
        lang: language,
      };
      console.log('Social Blocks', payload.structure.blocks);

      fetcher.submit(payload as any, {
        action: '/api/socials',
        method: 'POST',
        encType: 'application/json',
      });

      // if (!res.ok) throw new Error(`Save failed: ${res.status}`);

      // const json = (await res.json()) as {
      //   ok: true;
      //   updatedAt: string;
      //   versionHash: string;
      // };

      // setLastSavedAt(json.updatedAt);
      // setVersionHash(json.versionHash);
    } finally {
      setSaving(false);
    }
  }

  // const debouncedSave = useDebouncedCallback(saveNow, 800);

  // 본문 변경 저장(디바운스)
  // useEffect(() => {
  //   if (!isClient) return;

  //   // BlockNote 변경 구독 (에디터 API는 버전에 따라 다를 수 있음)
  //   // 아래는 "변경 이벤트"가 있다고 가정한 형태.
  //   // 실제로는 editor.onChange / editor.onEditorContentChange 류를 사용하면 됨.
  //   const unsubscribe =
  //     (editor as any).onChange?.(() => {
  //       const blocks = editor.document as unknown as BNBlock[];
  //       debouncedSave(blocks);
  //     }) ?? (() => {});

  //   return () => unsubscribe?.();
  //   // eslint-disable-next-line react-hooks/exhaustive-deps
  // }, [editor, isClient]);

  if (!isClient) {
    // SSR 시 placeholder
    return <div className="p-4 text-sm opacity-70">Loading editor…</div>;
  }

  return (
    <div className={cn('p-4', className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="text-xs opacity-70">
          {saving
            ? 'Saving…'
            : lastSavedAt
              ? `Saved ${new Date(lastSavedAt).toLocaleString()}`
              : 'Not saved yet'}
          {versionHash ? ` · v=${versionHash.slice(0, 10)}…` : ''}
        </div>

        <button
          className="rounded-md border px-3 py-1 text-sm"
          onClick={() => {
            const blocks = editor.document as unknown as BNBlock[];
            void saveNow(blocks);
          }}
        >
          저장
        </button>
      </div>

      <div className="rounded-xl border p-3">
        <BlockNoteView editor={editor}>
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
