// 스타일(필수)
import '@blocknote/mantine/style.css';

import {
  BlockNoteSchema,
  createHeadingBlockSpec,
  defaultBlockSpecs,
  defaultInlineContentSpecs,
} from '@blocknote/core';
import { filterSuggestionItems } from '@blocknote/core/extensions';
import { BlockNoteView } from '@blocknote/mantine';
// BlockNote (React)
import { SuggestionMenuController, useCreateBlockNote } from '@blocknote/react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { cn } from '~/lib/utils';

import { Mention } from './components/mention';
import {
  type MentionItem,
  MentionSuggestionMenu,
} from './components/mention-suggestion-menu';

// * BlockNote 스키마 설정
const {
  video,
  audio,
  file,
  // 필요 없으면 더 빼기
  ...remaining
} = defaultBlockSpecs;

const schema = BlockNoteSchema.create({
  blockSpecs: {
    ...remaining,
    // heading만 다시 덮어서 토글 기능 OFF
    heading: createHeadingBlockSpec({
      allowToggleHeadings: false,
      levels: [1, 2, 3, 4, 5, 6],
    }),
  },
  inlineContentSpecs: {
    ...defaultInlineContentSpecs,
    mention: Mention,
  },
});

export type MentionCandidate = {
  id: string; // handle
  display: string; // 표시명
  avatar?: {
    largeUrl?: string;
    blurhash?: string;
  };
};

// --------------------
// 1) 너의 DB 구조에 맞춘 타입(간소화)
// --------------------
type SocialBlock = {
  _id?: string; // Mongo ObjectId를 쓰면 서버에서 채우는 걸 권장(클라에선 optional)
  type: string;
  createdAt?: string;
  updatedAt?: string;

  // 실제 block payload는 type별로 달라지므로 any/union 가능
  // 여기서는 예시로 content/props 등을 넣는 방식으로 둠
  [key: string]: unknown;
};

type SocialStructure = { blocks: SocialBlock[] };

type SocialDraft = {
  _id: string;
  title?: string;
  structure?: SocialStructure;
  updatedAt?: string;
  versionHash?: string;
};

// --------------------
// 2) BlockNote 블록 <-> SocialBlock 변환
// --------------------
// BlockNote의 내부 블록 타입은 "Block" 구조( id, type, content, props, children ... )를 가짐.
// 여기서는 "필드 대부분을 그대로 저장"하는 패턴을 사용.
type BNBlock = {
  id: string;
  type: string;
  props?: Record<string, unknown>;
  content?: unknown;
  children?: BNBlock[];
};

function bnBlocksToSocialBlocks(bn: BNBlock[]): SocialBlock[] {
  // id -> _id로 저장할 수도 있지만, Mongo ObjectId를 강제하고 싶으면
  // 클라에서 _id를 만들지 말고 서버에서 각 블록에 _id를 부여하는 편이 운영이 쉽다.
  return bn.map((b) => ({
    type: b.type,
    // createdAt/updatedAt은 서버에서 넣는 것을 권장
    props: b.props ?? {},
    content: b.content ?? null,
    children: b.children ? bnBlocksToSocialBlocks(b.children) : [],
  }));
}

function socialBlocksToBnBlocks(blocks: SocialBlock[]): BNBlock[] {
  // BlockNote는 블록에 고유 id가 필요.
  // DB에서 _id를 그대로 id로 써도 되는데,
  // "기존 블록 유지(드래그/편집시 diff)"를 원하면 id 안정성이 중요함.
  // 여기서는 blocks에 _id가 없을 수도 있다고 가정하고, 임시 id를 생성.
  const makeId = () => `tmp_${Math.random().toString(36).slice(2)}`;

  return blocks.map((b) => ({
    id: typeof b._id === 'string' && b._id ? b._id : makeId(),
    type: b.type,
    props: (b.props as Record<string, unknown>) ?? {},
    content: b.content ?? null,
    children: Array.isArray(b.children)
      ? socialBlocksToBnBlocks(b.children as SocialBlock[])
      : [],
  }));
}

// --------------------
// 3) debounce 유틸
// --------------------
function useDebouncedCallback<T extends (...args: any[]) => void>(
  fn: T,
  delayMs: number,
) {
  const timer = useRef<number | null>(null);

  return useMemo(() => {
    return (...args: Parameters<T>) => {
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => fn(...args), delayMs);
    };
  }, [fn, delayMs]);
}

interface Props {
  draft?: SocialDraft;
  className?: string;
  candidates: MentionCandidate[];
}

export default function FeedNote({
  draft,
  className,
  candidates = [{ id: 'test', display: '테스트' }],
}: Props) {
  const [title, _setTitle] = useState(draft?.title ?? '');
  const [isClient, setIsClient] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastSavedAt, _setLastSavedAt] = useState<string | null>(null);
  const [versionHash, _setVersionHash] = useState(draft?.versionHash ?? '');

  // SSR 회피
  useEffect(() => setIsClient(true), []);

  // 초기 문서 블록 세팅
  const initialBnBlocks = useMemo(() => {
    const blocks = draft?.structure?.blocks ?? [];
    // 비어있으면 paragraph 하나 기본 생성
    if (!blocks.length) {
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
    return socialBlocksToBnBlocks(blocks);
  }, [draft?.structure]);

  // BlockNote editor 생성
  const editor = useCreateBlockNote({
    initialContent: initialBnBlocks as any, // BlockNote 타입이 더 엄격하면 맞춰주면 됨
    schema,
  });

  const getMentionMenuItems = (ed: typeof schema.BlockNoteEditor): MentionItem[] => {
    return candidates.map((u) => ({
      title: u.display,
      user: u,
      onItemClick: () => {
        ed.insertInlineContent([
          {
            type: 'mention',
            props: {
              id: u.id,
              name: u.display,
              avatarUrl: u.avatar?.largeUrl ?? '',
            } as any,
          },
          ' ',
        ]);
      },
    }));
  };

  // 저장 함수
  async function saveNow(nextTitle: string, nextBlocks: BNBlock[]) {
    setSaving(true);
    try {
      const payload = {
        title: nextTitle,
        structure: {
          blocks: bnBlocksToSocialBlocks(nextBlocks),
        } satisfies SocialStructure,
      };

      console.log('blocks', payload);

      // const res = await fetch(`/api/social/${draft?._id}`, {
      //   method: 'PATCH',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify(payload),
      // });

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

  const debouncedSave = useDebouncedCallback(saveNow, 800);

  // 제목 변경 저장(디바운스)
  useEffect(() => {
    if (!isClient) return;
    const blocks = editor.document as unknown as BNBlock[];
    debouncedSave(title, blocks);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title]);

  // 본문 변경 저장(디바운스)
  useEffect(() => {
    if (!isClient) return;

    // BlockNote 변경 구독 (에디터 API는 버전에 따라 다를 수 있음)
    // 아래는 "변경 이벤트"가 있다고 가정한 형태.
    // 실제로는 editor.onChange / editor.onEditorContentChange 류를 사용하면 됨.
    const unsubscribe =
      (editor as any).onChange?.(() => {
        const blocks = editor.document as unknown as BNBlock[];
        debouncedSave(title, blocks);
      }) ?? (() => {});

    return () => unsubscribe?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, isClient, title]);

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
            void saveNow(title, blocks);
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
            getItems={async (query) =>
              filterSuggestionItems(getMentionMenuItems(editor), query)
            }
            suggestionMenuComponent={MentionSuggestionMenu}
            onItemClick={(item) => item.onItemClick()}
          />
        </BlockNoteView>
      </div>
    </div>
  );
}
