import { useState } from 'react';

import type {
  HeadingBlock,
  InlineNode,
  ListKind,
  ParagraphBlock,
} from '~/common/types/post-blocks-v1.types';
import { PostBlockRenderer } from '~/components/domain/post/renderer/post-block-renderer';
import type { PostPresentationOptions } from '~/components/domain/post/renderer/types/post-renderer.types';
import { Button } from '~/components/ui/primitives/button';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';
import {
  checklist,
  heading,
  inlineNodes,
  list,
  paragraph,
  quote,
  text,
} from './fixtures';

type Variant = NonNullable<PostPresentationOptions['variant']>;
type Alignment = NonNullable<NonNullable<ParagraphBlock['props']>['textAlign']>;
type HeadingLevel = `${HeadingBlock['level']}`;

const headingLevels = [
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
] as const satisfies readonly HeadingLevel[];

const variantOptions = [
  { label: '상세 본문', value: 'article' },
  { label: '피드', value: 'feed' },
] as const satisfies readonly { label: string; value: Variant }[];
const alignmentOptions = [
  { label: '왼쪽', value: 'left' },
  { label: '가운데', value: 'center' },
  { label: '오른쪽', value: 'right' },
  { label: '양쪽', value: 'justify' },
] as const satisfies readonly { label: string; value: Alignment }[];

export function PostHeadingStory() {
  const [level, setLevel] = useState<HeadingLevel>('2');
  const [variant, setVariant] = useState<Variant>('article');
  const [alignment, setAlignment] = useState<Alignment>('left');
  const [first, setFirst] = useState(true);

  return (
    <>
      <StorySection
        title="제목 조절"
        description="의미에 맞는 제목 단계를 유지하면서 본문과 피드의 크기 및 첫 블록 간격을 확인합니다."
      >
        <StoryControls>
          <StorySelectControl<HeadingLevel>
            label="제목 단계"
            options={headingLevels.map((value) => ({
              label: `H${value}`,
              value,
            }))}
            value={level}
            onValueChange={setLevel}
          />
          <StorySelectControl<Variant>
            label="표시 위치"
            options={variantOptions}
            value={variant}
            onValueChange={setVariant}
          />
          <StorySelectControl<Alignment>
            label="정렬"
            options={alignmentOptions}
            value={alignment}
            onValueChange={setAlignment}
          />
          <Button
            appearance="soft"
            tone="neutral"
            aria-pressed={first}
            onClick={() => setFirst(!first)}
          >
            첫 블록: {first ? '예' : '아니요'}
          </Button>
        </StoryControls>
        <PreviewCanvas>
          <PostBlockRenderer
            block={{
              ...heading,
              level: Number(level) as HeadingBlock['level'],
              props: { textAlign: alignment },
            }}
            presentation={{ variant }}
            isFirstDocumentBlock={first}
          />
        </PreviewCanvas>
      </StorySection>
      <StorySection title="제목 단계 비교">
        <PreviewCanvas>
          {([1, 2, 3, 4, 5, 6] as const).map((level) => (
            <PostBlockRenderer
              key={level}
              block={{
                ...heading,
                id: `heading-${level}`,
                level,
                content: text(`H${level} · 작은 기록이 만드는 변화`),
              }}
              presentation={{ variant }}
            />
          ))}
        </PreviewCanvas>
      </StorySection>
    </>
  );
}

export function PostParagraphStory() {
  const [alignment, setAlignment] = useState<Alignment>('left');
  const [variant, setVariant] = useState<Variant>('article');
  return (
    <>
      <StorySection
        title="본문과 줄바꿈"
        description="한국어 문장, 명시적인 줄바꿈, 빈 문단을 확인합니다."
      >
        <StoryControls>
          <StorySelectControl<Alignment>
            label="정렬"
            options={alignmentOptions}
            value={alignment}
            onValueChange={setAlignment}
          />
          <StorySelectControl<Variant>
            label="표시 위치"
            options={variantOptions}
            value={variant}
            onValueChange={setVariant}
          />
        </StoryControls>
        <PreviewCanvas>
          <PostBlockRenderer
            block={{ ...paragraph, props: { textAlign: alignment } }}
            presentation={{ variant }}
          />
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="빈 문단과 긴 문자열"
        description="빈 문단도 글의 간격을 유지하고 긴 문자열은 가로 넘침 없이 표시해야 합니다."
      >
        <PreviewCanvas>
          <PostBlockRenderer block={{ ...paragraph, content: text('빈 문단 앞') }} />
          <PostBlockRenderer
            block={{ ...paragraph, id: 'empty-paragraph', content: [] }}
          />
          <PostBlockRenderer
            block={{ ...paragraph, id: 'after-empty', content: text('빈 문단 뒤') }}
          />
          <PostBlockRenderer
            block={{
              ...paragraph,
              id: 'long-string',
              content: text('긴주소예시/' + 'very-long-document-title-'.repeat(12)),
            }}
          />
        </PreviewCanvas>
      </StorySection>
    </>
  );
}

export function PostInlineStory() {
  const colors = [
    'gray',
    'brown',
    'red',
    'orange',
    'yellow',
    'green',
    'blue',
    'purple',
    'pink',
  ];
  const palette: InlineNode[] = colors.flatMap((color) => [
    {
      type: 'text',
      text: ` ${color} `,
      style: { textColor: color, backgroundColor: color },
    },
    { type: 'text', text: ' ' },
  ]);
  return (
    <>
      <StorySection
        title="텍스트 서식"
        description="강조, 기울임, 밑줄, 취소선, 코드, 링크와 멘션을 함께 표시합니다. 멘션은 이 예시에서 읽기 전용입니다."
      >
        <PreviewCanvas>
          <PostBlockRenderer
            block={{ ...paragraph, content: inlineNodes }}
            presentation={{ mentionMode: 'none' }}
          />
        </PreviewCanvas>
      </StorySection>
      <StorySection
        title="저장된 텍스트 색상"
        description="게시물의 색상 의미를 유지하며 밝은 테마와 어두운 테마에서 가독성을 확인합니다."
      >
        <PreviewCanvas>
          <PostBlockRenderer block={{ ...paragraph, content: palette }} />
        </PreviewCanvas>
      </StorySection>
    </>
  );
}

export function PostListStory() {
  const [kind, setKind] = useState<Exclude<ListKind, 'check'>>('bullet');
  const [start, setStart] = useState('3');
  return (
    <StorySection
      title="목록과 중첩"
      description="글머리표와 번호 목록을 전환하고 긴 항목의 줄바꿈 및 중첩 목록을 확인합니다."
    >
      <StoryControls>
        <StorySelectControl<Exclude<ListKind, 'check'>>
          label="목록 종류"
          options={[
            { label: '글머리표', value: 'bullet' },
            { label: '번호', value: 'ordered' },
          ]}
          value={kind}
          onValueChange={setKind}
        />
        <StorySelectControl
          label="시작 번호"
          options={['1', '3', '10'].map((value) => ({ label: value, value }))}
          value={start}
          onValueChange={setStart}
        />
      </StoryControls>
      <PreviewCanvas>
        <PostBlockRenderer block={{ ...list, kind, start: Number(start) }} />
      </PreviewCanvas>
    </StorySection>
  );
}

export function PostChecklistStory() {
  return (
    <StorySection
      title="읽기 전용 체크리스트"
      description="체크 여부는 저장된 게시물 내용을 따릅니다. 클릭이나 키보드 입력으로 값이 변경되지 않으며 중첩 항목도 같은 규칙을 따릅니다."
    >
      <PreviewCanvas>
        <PostBlockRenderer block={checklist} />
      </PreviewCanvas>
    </StorySection>
  );
}

export function PostQuoteStory() {
  return (
    <>
      <StorySection title="인용과 출처">
        <PreviewCanvas>
          <PostBlockRenderer block={quote} />
        </PreviewCanvas>
      </StorySection>
      <StorySection title="여러 줄 인용">
        <PreviewCanvas>
          <PostBlockRenderer
            block={{ ...quote, cite: undefined, content: paragraph.content }}
          />
        </PreviewCanvas>
      </StorySection>
    </>
  );
}

export function PostDividerStory() {
  return (
    <StorySection
      title="내용 사이의 구분"
      description="본문 흐름을 나누는 의미 있는 구분선입니다."
    >
      <PreviewCanvas>
        <PostBlockRenderer block={{ ...paragraph, content: text('이전 이야기') }} />
        <PostBlockRenderer block={{ id: 'story-divider', type: 'divider' }} />
        <PostBlockRenderer block={{ ...paragraph, content: text('다음 이야기') }} />
      </PreviewCanvas>
    </StorySection>
  );
}
