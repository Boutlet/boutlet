import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  Grid2X2Icon,
  ItalicIcon,
  ListIcon,
  Rows3Icon,
  StrikethroughIcon,
  UnderlineIcon,
} from 'lucide-react';
import { useState } from 'react';

import { Toggle } from '~/components/ui/primitives/toggle';
import {
  ToggleGroup,
  type ToggleGroupProps,
} from '~/components/ui/primitives/toggle-group';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type Alignment = 'center' | 'justify' | 'left' | 'right';
type TextFormat = 'bold' | 'italic' | 'strike' | 'underline';
type ToggleGroupAppearance = NonNullable<ToggleGroupProps['appearance']>;
type ToggleGroupSize = NonNullable<ToggleGroupProps['size']>;
type ToggleGroupTone = NonNullable<ToggleGroupProps['tone']>;
type ToggleGroupAttachment = 'attached' | 'detached';

const appearanceOptions = [
  { label: '배경 없음', value: 'ghost' },
  { label: '옅은 배경', value: 'soft' },
  { label: '테두리', value: 'outline' },
] as const satisfies readonly { label: string; value: ToggleGroupAppearance }[];

const sizeOptions = [
  { label: '아주 작게', value: 'xs' },
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
] as const satisfies readonly { label: string; value: ToggleGroupSize }[];

const toneOptions = [
  { label: '브랜드', value: 'brand' },
  { label: '중립', value: 'neutral' },
  { label: '위험', value: 'danger' },
] as const satisfies readonly { label: string; value: ToggleGroupTone }[];

const attachmentOptions = [
  { label: '붙여 배치', value: 'attached' },
  { label: '간격을 두고 배치', value: 'detached' },
] as const satisfies readonly { label: string; value: ToggleGroupAttachment }[];

export function ToggleGroupStory() {
  const [alignment, setAlignment] = useState<Alignment[]>(['left']);
  const [formats, setFormats] = useState<TextFormat[]>(['bold', 'italic']);
  const [appearance, setAppearance] = useState<ToggleGroupAppearance>('ghost');
  const [size, setSize] = useState<ToggleGroupSize>('md');
  const [tone, setTone] = useState<ToggleGroupTone>('brand');
  const [attachment, setAttachment] = useState<ToggleGroupAttachment>('attached');

  return (
    <>
      <StorySection
        title="단일 선택"
        description="그룹의 값은 항상 문자열 배열입니다. multiple이 없으면 새 항목을 누를 때 이전 선택이 해제되고, 같은 항목을 다시 누르면 선택이 없어질 수 있습니다."
      >
        <StoryControls>
          <StorySelectControl<ToggleGroupAppearance>
            label="표현 방식"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<ToggleGroupSize>
            label="크기"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<ToggleGroupTone>
            label="색상"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<ToggleGroupAttachment>
            label="배치"
            options={attachmentOptions}
            value={attachment}
            onValueChange={setAttachment}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid w-fit justify-items-center gap-4">
            <ToggleGroup<Alignment>
              aria-label="텍스트 정렬"
              value={alignment}
              appearance={appearance}
              size={size}
              tone={tone}
              attached={attachment === 'attached'}
              onValueChange={setAlignment}
            >
              <Toggle aria-label="왼쪽 정렬" value="left">
                <AlignLeftIcon aria-hidden="true" />
              </Toggle>
              <Toggle aria-label="가운데 정렬" value="center">
                <AlignCenterIcon aria-hidden="true" />
              </Toggle>
              <Toggle aria-label="오른쪽 정렬" value="right">
                <AlignRightIcon aria-hidden="true" />
              </Toggle>
              <Toggle aria-label="양쪽 정렬" value="justify">
                <AlignJustifyIcon aria-hidden="true" />
              </Toggle>
            </ToggleGroup>
            <span className="text-xs font-semibold text-muted-foreground">
              선택한 항목: {alignment[0] ?? '없음'}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="여러 항목 선택"
        description="multiple을 사용하면 각 항목을 독립적으로 선택할 수 있습니다. 그룹은 선택한 값을 하나의 문자열 배열로 관리합니다."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-fit justify-items-center gap-4">
            <ToggleGroup<TextFormat>
              aria-label="텍스트 서식"
              multiple
              value={formats}
              appearance="soft"
              tone="neutral"
              onValueChange={setFormats}
            >
              <Toggle aria-label="굵게" value="bold">
                <BoldIcon aria-hidden="true" />
              </Toggle>
              <Toggle aria-label="기울임" value="italic">
                <ItalicIcon aria-hidden="true" />
              </Toggle>
              <Toggle aria-label="밑줄" value="underline">
                <UnderlineIcon aria-hidden="true" />
              </Toggle>
              <Toggle aria-label="취소선" value="strike">
                <StrikethroughIcon aria-hidden="true" />
              </Toggle>
            </ToggleGroup>
            <span className="max-w-64 text-center text-xs font-semibold text-muted-foreground">
              활성 항목: {formats.length ? formats.join(', ') : '없음'}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="세로 탐색"
        description="배치 방향에 따라 방향키 탐색 축이 바뀝니다. Home과 End 키를 사용할 수 있으며, 비활성 항목은 건너뜁니다."
      >
        <PreviewCanvas>
          <ToggleGroup
            aria-label="콘텐츠 배치"
            defaultValue={['list']}
            orientation="vertical"
            appearance="outline"
            tone="brand"
            attached={false}
          >
            <Toggle value="list">
              <ListIcon aria-hidden="true" />
              목록
            </Toggle>
            <Toggle value="grid">
              <Grid2X2Icon aria-hidden="true" />
              격자
            </Toggle>
            <Toggle value="rows">
              <Rows3Icon aria-hidden="true" />행
            </Toggle>
            <Toggle value="compact" disabled>
              촘촘하게
            </Toggle>
          </ToggleGroup>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
