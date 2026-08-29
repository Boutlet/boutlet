import { Progress as BaseProgress } from '@base-ui/react/progress';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { progressVariants } from './progress.variants';

const styles = progressVariants();

export type ProgressStatus = BaseProgress.Status;
export type ProgressState = BaseProgress.Root.State;
export type ProgressProps = BaseProgress.Root.Props &
  VariantProps<typeof progressVariants>;

export function Progress({ className, size, tone, ...props }: ProgressProps) {
  return (
    <BaseProgress.Root
      {...props}
      data-slot="progress"
      className={mergeStateClassName<BaseProgress.Root.State>(
        progressVariants({ size, tone }).root(),
        className,
      )}
    />
  );
}

export type ProgressLabelState = BaseProgress.Label.State;
export type ProgressLabelProps = BaseProgress.Label.Props;

export function ProgressLabel({ className, ...props }: ProgressLabelProps) {
  return (
    <BaseProgress.Label
      {...props}
      data-slot="progress-label"
      className={mergeStateClassName<BaseProgress.Label.State>(styles.label(), className)}
    />
  );
}

export type ProgressValueState = BaseProgress.Value.State;
export type ProgressValueProps = BaseProgress.Value.Props;

export function ProgressValue({ className, ...props }: ProgressValueProps) {
  return (
    <BaseProgress.Value
      {...props}
      data-slot="progress-value"
      className={mergeStateClassName<BaseProgress.Value.State>(styles.value(), className)}
    />
  );
}

export type ProgressTrackState = BaseProgress.Track.State;
export type ProgressTrackProps = BaseProgress.Track.Props;

export function ProgressTrack({ className, ...props }: ProgressTrackProps) {
  return (
    <BaseProgress.Track
      {...props}
      data-slot="progress-track"
      className={mergeStateClassName<BaseProgress.Track.State>(styles.track(), className)}
    />
  );
}

export type ProgressIndicatorState = BaseProgress.Indicator.State;
export type ProgressIndicatorProps = BaseProgress.Indicator.Props;

export function ProgressIndicator({ className, ...props }: ProgressIndicatorProps) {
  return (
    <BaseProgress.Indicator
      {...props}
      data-slot="progress-indicator"
      className={mergeStateClassName<BaseProgress.Indicator.State>(
        styles.indicator(),
        className,
      )}
    />
  );
}
