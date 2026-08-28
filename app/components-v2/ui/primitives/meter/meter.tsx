import { Meter as BaseMeter } from '@base-ui/react/meter';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { meterVariants } from './meter.variants';

const styles = meterVariants();

export type MeterState = BaseMeter.Root.State;
export type MeterProps = BaseMeter.Root.Props & VariantProps<typeof meterVariants>;

export function Meter({ className, size, tone, ...props }: MeterProps) {
  return (
    <BaseMeter.Root
      {...props}
      data-slot="meter"
      className={mergeStateClassName<BaseMeter.Root.State>(
        meterVariants({ size, tone }).root(),
        className,
      )}
    />
  );
}

export type MeterLabelState = BaseMeter.Label.State;
export type MeterLabelProps = BaseMeter.Label.Props;

export function MeterLabel({ className, ...props }: MeterLabelProps) {
  return (
    <BaseMeter.Label
      {...props}
      data-slot="meter-label"
      className={mergeStateClassName<BaseMeter.Label.State>(styles.label(), className)}
    />
  );
}

export type MeterValueState = BaseMeter.Value.State;
export type MeterValueProps = BaseMeter.Value.Props;

export function MeterValue({ className, ...props }: MeterValueProps) {
  return (
    <BaseMeter.Value
      {...props}
      data-slot="meter-value"
      className={mergeStateClassName<BaseMeter.Value.State>(styles.value(), className)}
    />
  );
}

export type MeterTrackState = BaseMeter.Track.State;
export type MeterTrackProps = BaseMeter.Track.Props;

export function MeterTrack({ className, ...props }: MeterTrackProps) {
  return (
    <BaseMeter.Track
      {...props}
      data-slot="meter-track"
      className={mergeStateClassName<BaseMeter.Track.State>(styles.track(), className)}
    />
  );
}

export type MeterIndicatorState = BaseMeter.Indicator.State;
export type MeterIndicatorProps = BaseMeter.Indicator.Props;

export function MeterIndicator({ className, ...props }: MeterIndicatorProps) {
  return (
    <BaseMeter.Indicator
      {...props}
      data-slot="meter-indicator"
      className={mergeStateClassName<BaseMeter.Indicator.State>(
        styles.indicator(),
        className,
      )}
    />
  );
}
