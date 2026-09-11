import { useState } from 'react';

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '~/components/ui/primitives/field';
import { TextArea, type TextAreaProps } from '~/components/ui/primitives/text-area';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type TextAreaControlSize = NonNullable<TextAreaProps['controlSize']>;
type TextAreaResize = NonNullable<TextAreaProps['resize']>;

const sizeOptions = [
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
] as const satisfies readonly { label: string; value: TextAreaControlSize }[];

const resizeOptions = [
  { label: '세로', value: 'vertical' },
  { label: '가로', value: 'horizontal' },
  { label: '가로·세로', value: 'both' },
  { label: '없음', value: 'none' },
] as const satisfies readonly { label: string; value: TextAreaResize }[];

export function TextAreaStory() {
  const [controlSize, setControlSize] = useState<TextAreaControlSize>('md');
  const [resize, setResize] = useState<TextAreaResize>('vertical');
  const [bio, setBio] = useState('');
  const [feedback, setFeedback] = useState('');

  return (
    <>
      <StorySection
        title="직접 조작하기"
        description="기본 textarea API를 그대로 사용합니다. controlSize는 Input과 같은 크기 체계를 따르며, onValueChange로 입력값을 제어합니다."
      >
        <StoryControls>
          <StorySelectControl<TextAreaControlSize>
            label="입력 크기"
            options={sizeOptions}
            value={controlSize}
            onValueChange={setControlSize}
          />
          <StorySelectControl<TextAreaResize>
            label="크기 조절 방향"
            options={resizeOptions}
            value={resize}
            onValueChange={setResize}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto w-full max-w-lg">
            <label
              htmlFor="bui-text-area-bio"
              className="mb-1.5 block text-xs font-semibold text-foreground"
            >
              프로필 소개
            </label>
            <TextArea
              id="bui-text-area-bio"
              controlSize={controlSize}
              resize={resize}
              rows={4}
              maxLength={240}
              value={bio}
              placeholder="만들고 있는 서비스나 프로젝트를 소개하세요"
              onValueChange={setBio}
            />
            <p className="mt-1.5 text-right text-[11px] text-muted-foreground">
              {bio.length}/240
            </p>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="입력값 검증"
        description="TextArea는 Base UI Field.Control을 통해 렌더링되므로 레이블, 설명, 기본 유효성 검사, 방문 상태와 Form 오류가 자동으로 연결됩니다."
      >
        <PreviewCanvas>
          <Field name="feedback" validationMode="onBlur" className="mx-auto max-w-lg">
            <FieldLabel>제품 의견</FieldLabel>
            <TextArea
              required
              minLength={20}
              maxLength={500}
              value={feedback}
              placeholder="개선할 점을 알려주세요"
              onValueChange={setFeedback}
            />
            <FieldDescription>20자 이상 입력하세요.</FieldDescription>
            <FieldError match="valueMissing">의견을 입력하세요.</FieldError>
            <FieldError match="tooShort">의견은 20자 이상이어야 합니다.</FieldError>
          </Field>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="기본 입력 상태"
        description="disabled, readOnly, rows, wrap, aria-invalid 등 기본 속성을 사용하며, Input과 같은 상태별 스타일을 적용합니다."
      >
        <div className="grid gap-4 rounded-[0.875rem] border border-border bg-surface p-4 t:grid-cols-2">
          <TextArea aria-label="기본 여러 줄 입력창" rows={3} placeholder="기본" />
          <TextArea
            aria-label="값이 입력된 여러 줄 입력창"
            rows={3}
            defaultValue="여러 줄로 입력할 수 있는 내용입니다."
          />
          <TextArea
            aria-label="오류가 있는 여러 줄 입력창"
            aria-invalid
            rows={3}
            resize="none"
            placeholder="오류"
          />
          <TextArea
            aria-label="비활성 여러 줄 입력창"
            disabled
            rows={3}
            placeholder="비활성"
          />
          <TextArea
            aria-label="읽기 전용 여러 줄 입력창"
            readOnly
            rows={3}
            wrap="soft"
            defaultValue="이 내용은 선택할 수 있지만 수정할 수 없습니다."
            className="t:col-span-2"
          />
        </div>
      </StorySection>
    </>
  );
}
