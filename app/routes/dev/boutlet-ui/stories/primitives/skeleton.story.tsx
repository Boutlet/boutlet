import { useState } from 'react';

import { Skeleton, type SkeletonProps } from '~/components/ui/primitives/skeleton';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type SkeletonMotion = NonNullable<SkeletonProps['motion']>;
type SkeletonRadius = NonNullable<SkeletonProps['radius']>;

const motionOptions = [
  { label: '빛이 지나가는 효과', value: 'shimmer' },
  { label: '깜빡임', value: 'pulse' },
  { label: '없음', value: 'none' },
] as const satisfies readonly { label: string; value: SkeletonMotion }[];

const radiusOptions = [
  { label: '없음', value: 'none' },
  { label: '작게', value: 'sm' },
  { label: '보통', value: 'md' },
  { label: '크게', value: 'lg' },
  { label: '완전히 둥글게', value: 'full' },
] as const satisfies readonly { label: string; value: SkeletonRadius }[];

export function SkeletonStory() {
  const [motion, setMotion] = useState<SkeletonMotion>('shimmer');
  const [radius, setRadius] = useState<SkeletonRadius>('md');

  return (
    <StorySection
      title="콘텐츠 로딩 표시"
      description="Skeleton의 크기는 사용하는 화면에서 정합니다. BUI는 중립 배경, 모양, 동작 줄이기 설정을 고려한 로딩 효과를 제공합니다."
    >
      <StoryControls>
        <StorySelectControl<SkeletonMotion>
          label="애니메이션"
          options={motionOptions}
          value={motion}
          onValueChange={setMotion}
        />
        <StorySelectControl<SkeletonRadius>
          label="모서리 둥글기"
          options={radiusOptions}
          value={radius}
          onValueChange={setRadius}
        />
      </StoryControls>

      <PreviewCanvas>
        <div
          aria-busy="true"
          className="mx-auto flex w-full max-w-lg gap-4 rounded-[0.875rem] border border-border bg-surface-raised p-5"
        >
          <span className="sr-only" role="status">
            계정 활동을 불러오는 중
          </span>
          <Skeleton className="size-12 shrink-0" motion={motion} radius="full" />
          <div className="min-w-0 flex-1 space-y-3">
            <Skeleton className="h-4 w-2/5" motion={motion} radius={radius} />
            <Skeleton className="h-3 w-full" motion={motion} radius={radius} />
            <Skeleton className="h-3 w-4/5" motion={motion} radius={radius} />
            <div className="flex gap-2 pt-1">
              <Skeleton className="h-7 w-20" motion={motion} radius={radius} />
              <Skeleton className="h-7 w-24" motion={motion} radius={radius} />
            </div>
          </div>
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}
