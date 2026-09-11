import { useState } from 'react';

import { Input, type InputProps } from '~/components/ui/primitives/input';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type InputControlSize = NonNullable<InputProps['controlSize']>;

const sizeOptions = [
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
] as const satisfies readonly { label: string; value: InputControlSize }[];

export function InputStory() {
  const [controlSize, setControlSize] = useState<InputControlSize>('md');
  const [name, setName] = useState('');

  return (
    <>
      <StorySection
        title="직접 조작하기"
        description="Base UI의 onValueChange API로 입력값을 제어합니다."
      >
        <StoryControls>
          <StorySelectControl<InputControlSize>
            label="입력 크기"
            options={sizeOptions}
            value={controlSize}
            onValueChange={setControlSize}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto w-full max-w-sm">
            <label
              htmlFor="bui-input-display-name"
              className="mb-1.5 block text-xs font-semibold text-foreground"
            >
              표시 이름
            </label>
            <Input
              id="bui-input-display-name"
              controlSize={controlSize}
              value={name}
              maxLength={40}
              placeholder="표시 이름을 입력하세요"
              onValueChange={setName}
            />
            <p className="mt-1.5 text-right text-[11px] text-muted-foreground">
              {name.length}/40
            </p>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="상태별 예시"
        description="기본 HTML 속성과 Base UI Field 상태에 같은 스타일 규칙을 적용합니다."
      >
        <div className="grid gap-4 rounded-[0.875rem] border border-border bg-surface p-4 t:grid-cols-2">
          <Input aria-label="기본 입력창" placeholder="기본" />
          <Input aria-label="값이 입력된 입력창" defaultValue="입력된 값" />
          <Input aria-label="오류가 있는 입력창" aria-invalid placeholder="오류" />
          <Input aria-label="비활성 입력창" disabled placeholder="비활성" />
          <Input aria-label="읽기 전용 입력창" readOnly defaultValue="읽기 전용 값" />
        </div>
      </StorySection>
    </>
  );
}
