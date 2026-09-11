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
  { label: 'Shimmer', value: 'shimmer' },
  { label: 'Pulse', value: 'pulse' },
  { label: 'None', value: 'none' },
] as const satisfies readonly { label: string; value: SkeletonMotion }[];

const radiusOptions = [
  { label: 'None', value: 'none' },
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
  { label: 'Full', value: 'full' },
] as const satisfies readonly { label: string; value: SkeletonRadius }[];

export function SkeletonStory() {
  const [motion, setMotion] = useState<SkeletonMotion>('shimmer');
  const [radius, setRadius] = useState<SkeletonRadius>('md');

  return (
    <StorySection
      title="Content placeholders"
      description="Skeleton dimensions remain layout-owned, while BUI supplies neutral surfaces, shape, and reduced-motion-safe loading treatments."
    >
      <StoryControls>
        <StorySelectControl<SkeletonMotion>
          label="Motion"
          options={motionOptions}
          value={motion}
          onValueChange={setMotion}
        />
        <StorySelectControl<SkeletonRadius>
          label="Radius"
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
            Loading account activity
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
