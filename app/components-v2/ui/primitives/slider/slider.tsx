import { Slider as BaseSlider } from '@base-ui/react/slider';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { sliderVariants } from './slider.variants';

const styles = sliderVariants();

export type SliderProps<Value extends number | readonly number[] = number> =
  BaseSlider.Root.Props<Value> & VariantProps<typeof sliderVariants>;

export function Slider<Value extends number | readonly number[] = number>({
  className,
  size,
  tone,
  ...props
}: SliderProps<Value>) {
  return (
    <BaseSlider.Root<Value>
      {...props}
      data-slot="slider"
      className={mergeStateClassName<BaseSlider.Root.State>(
        sliderVariants({ size, tone }).root(),
        className,
      )}
    />
  );
}

export type SliderLabelProps = BaseSlider.Label.Props;

export function SliderLabel({ className, ...props }: SliderLabelProps) {
  return (
    <BaseSlider.Label
      {...props}
      data-slot="slider-label"
      className={mergeStateClassName<BaseSlider.Label.State>(styles.label(), className)}
    />
  );
}

export type SliderValueProps = BaseSlider.Value.Props;

export function SliderValue({ className, ...props }: SliderValueProps) {
  return (
    <BaseSlider.Value
      {...props}
      data-slot="slider-value"
      className={mergeStateClassName<BaseSlider.Value.State>(styles.value(), className)}
    />
  );
}

export type SliderControlProps = BaseSlider.Control.Props;

export function SliderControl({ className, ...props }: SliderControlProps) {
  return (
    <BaseSlider.Control
      {...props}
      data-slot="slider-control"
      className={mergeStateClassName<BaseSlider.Control.State>(
        styles.control(),
        className,
      )}
    />
  );
}

export type SliderTrackProps = BaseSlider.Track.Props;

export function SliderTrack({ className, ...props }: SliderTrackProps) {
  return (
    <BaseSlider.Track
      {...props}
      data-slot="slider-track"
      className={mergeStateClassName<BaseSlider.Track.State>(styles.track(), className)}
    />
  );
}

export type SliderIndicatorProps = BaseSlider.Indicator.Props;

export function SliderIndicator({ className, ...props }: SliderIndicatorProps) {
  return (
    <BaseSlider.Indicator
      {...props}
      data-slot="slider-indicator"
      className={mergeStateClassName<BaseSlider.Indicator.State>(
        styles.indicator(),
        className,
      )}
    />
  );
}

export type SliderThumbProps = BaseSlider.Thumb.Props;

export function SliderThumb({ className, ...props }: SliderThumbProps) {
  return (
    <BaseSlider.Thumb
      {...props}
      data-slot="slider-thumb"
      className={mergeStateClassName<BaseSlider.Thumb.State>(styles.thumb(), className)}
    />
  );
}
