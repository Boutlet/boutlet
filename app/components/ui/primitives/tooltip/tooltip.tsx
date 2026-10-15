import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components/utils/merge-state-class-name';

import { tooltipVariants } from './tooltip.variants';

const styles = tooltipVariants();

export type TooltipProviderState = BaseTooltip.Provider.State;
export type TooltipProviderProps = BaseTooltip.Provider.Props;

export function TooltipProvider({
  closeDelay = 80,
  delay = 500,
  ...props
}: TooltipProviderProps) {
  return <BaseTooltip.Provider {...props} closeDelay={closeDelay} delay={delay} />;
}

export type TooltipState = BaseTooltip.Root.State;
export type TooltipActions = BaseTooltip.Root.Actions;
export type TooltipChangeEventReason = BaseTooltip.Root.ChangeEventReason;
export type TooltipChangeEventDetails = BaseTooltip.Root.ChangeEventDetails;
export type TooltipHandle<Payload = unknown> = BaseTooltip.Handle<Payload>;

export const createTooltipHandle = BaseTooltip.createHandle;

export type TooltipProps<Payload = unknown> = BaseTooltip.Root.Props<Payload>;

export function Tooltip<Payload = unknown>(
  props: TooltipProps<Payload>,
): React.JSX.Element {
  return <BaseTooltip.Root<Payload> {...props} />;
}

export type TooltipTriggerState = BaseTooltip.Trigger.State;
export type TooltipTriggerProps<Payload = unknown> = BaseTooltip.Trigger.Props<Payload>;

export function TooltipTrigger<Payload = unknown>({
  className,
  ...props
}: TooltipTriggerProps<Payload>) {
  return (
    <BaseTooltip.Trigger<Payload>
      {...props}
      data-slot="tooltip-trigger"
      className={className}
    />
  );
}

export type TooltipPortalState = BaseTooltip.Portal.State;
export type TooltipPortalProps = BaseTooltip.Portal.Props;

export function TooltipPortal({ className, ...props }: TooltipPortalProps) {
  return (
    <BaseTooltip.Portal
      {...props}
      data-slot="tooltip-portal"
      className={mergeStateClassName<BaseTooltip.Portal.State>(
        styles.portal(),
        className,
      )}
    />
  );
}

export type TooltipPositionerState = BaseTooltip.Positioner.State;
export type TooltipPositionerProps = BaseTooltip.Positioner.Props;

export function TooltipPositioner({
  className,
  sideOffset = 8,
  ...props
}: TooltipPositionerProps) {
  return (
    <BaseTooltip.Positioner
      {...props}
      data-slot="tooltip-positioner"
      sideOffset={sideOffset}
      className={mergeStateClassName<BaseTooltip.Positioner.State>(
        styles.positioner(),
        className,
      )}
    />
  );
}

export type TooltipPopupState = BaseTooltip.Popup.State;
export type TooltipPopupProps = BaseTooltip.Popup.Props &
  VariantProps<typeof tooltipVariants>;

export function TooltipPopup({
  appearance,
  className,
  size,
  tone,
  ...props
}: TooltipPopupProps) {
  return (
    <BaseTooltip.Popup
      {...props}
      data-slot="tooltip-popup"
      data-appearance={appearance ?? 'solid'}
      className={mergeStateClassName<BaseTooltip.Popup.State>(
        tooltipVariants({ appearance, size, tone }).popup(),
        className,
      )}
    />
  );
}

export type TooltipArrowState = BaseTooltip.Arrow.State;
export type TooltipArrowProps = BaseTooltip.Arrow.Props;

export function TooltipArrow({ children, className, ...props }: TooltipArrowProps) {
  return (
    <BaseTooltip.Arrow
      {...props}
      data-slot="tooltip-arrow"
      className={mergeStateClassName<BaseTooltip.Arrow.State>(styles.arrow(), className)}
    >
      {children === undefined ? (
        <svg
          data-slot="tooltip-arrow-shape"
          aria-hidden="true"
          width="12"
          height="6"
          viewBox="0 0 12 6"
          fill="none"
        >
          <path d="M0 6 4.95 1.05a1.5 1.5 0 0 1 2.1 0L12 6Z" fill="currentColor" />
          <path
            d="M0 6 4.95 1.05a1.5 1.5 0 0 1 2.1 0L12 6"
            stroke="var(--tooltip-outline)"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        children
      )}
    </BaseTooltip.Arrow>
  );
}

export type TooltipViewportState = BaseTooltip.Viewport.State;
export type TooltipViewportProps = BaseTooltip.Viewport.Props;

export function TooltipViewport({ className, ...props }: TooltipViewportProps) {
  return (
    <BaseTooltip.Viewport
      {...props}
      data-slot="tooltip-viewport"
      className={mergeStateClassName<BaseTooltip.Viewport.State>(
        styles.viewport(),
        className,
      )}
    />
  );
}

export type TooltipContentProps = TooltipPopupProps & {
  /** Replaces the default arrow. Pass `null` to hide it. */
  arrow?: React.ReactNode;
  arrowProps?: Omit<TooltipArrowProps, 'children'>;
  container?: TooltipPortalProps['container'];
  align?: TooltipPositionerProps['align'];
  alignOffset?: TooltipPositionerProps['alignOffset'];
  side?: TooltipPositionerProps['side'];
  sideOffset?: TooltipPositionerProps['sideOffset'];
  portalProps?: Omit<TooltipPortalProps, 'children' | 'container'>;
  positionerProps?: Omit<
    TooltipPositionerProps,
    'align' | 'alignOffset' | 'children' | 'side' | 'sideOffset'
  >;
};

export function TooltipContent({
  align,
  alignOffset,
  arrow,
  arrowProps,
  children,
  container,
  portalProps,
  positionerProps,
  side,
  sideOffset,
  ...popupProps
}: TooltipContentProps) {
  return (
    <TooltipPortal {...portalProps} container={container}>
      <TooltipPositioner
        {...positionerProps}
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
      >
        <TooltipPopup {...popupProps}>
          {children}
          {arrow === undefined ? <TooltipArrow {...arrowProps} /> : arrow}
        </TooltipPopup>
      </TooltipPositioner>
    </TooltipPortal>
  );
}
