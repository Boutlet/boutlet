import { PreviewCard as BasePreviewCard } from '@base-ui/react/preview-card';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components/utils/merge-state-class-name';

import { previewCardVariants } from './preview-card.variants';

const styles = previewCardVariants();

export type PreviewCardState = BasePreviewCard.Root.State;
export type PreviewCardActions = BasePreviewCard.Root.Actions;
export type PreviewCardChangeEventReason = BasePreviewCard.Root.ChangeEventReason;
export type PreviewCardChangeEventDetails = BasePreviewCard.Root.ChangeEventDetails;
export type PreviewCardHandle<Payload = unknown> = BasePreviewCard.Handle<Payload>;

export const createPreviewCardHandle = BasePreviewCard.createHandle;

export type PreviewCardProps<Payload = unknown> = BasePreviewCard.Root.Props<Payload>;

export function PreviewCard<Payload = unknown>(
  props: PreviewCardProps<Payload>,
): React.JSX.Element {
  return <BasePreviewCard.Root<Payload> {...props} />;
}

export type PreviewCardTriggerState = BasePreviewCard.Trigger.State;
export type PreviewCardTriggerProps<Payload = unknown> =
  BasePreviewCard.Trigger.Props<Payload>;

export function PreviewCardTrigger<Payload = unknown>({
  className,
  ...props
}: PreviewCardTriggerProps<Payload>) {
  return (
    <BasePreviewCard.Trigger<Payload>
      {...props}
      data-slot="preview-card-trigger"
      className={mergeStateClassName<BasePreviewCard.Trigger.State>(
        styles.trigger(),
        className,
      )}
    />
  );
}

export type PreviewCardPortalState = BasePreviewCard.Portal.State;
export type PreviewCardPortalProps = BasePreviewCard.Portal.Props;

export function PreviewCardPortal({ className, ...props }: PreviewCardPortalProps) {
  return (
    <BasePreviewCard.Portal
      {...props}
      data-slot="preview-card-portal"
      className={mergeStateClassName<BasePreviewCard.Portal.State>(
        styles.portal(),
        className,
      )}
    />
  );
}

export type PreviewCardBackdropState = BasePreviewCard.Backdrop.State;
export type PreviewCardBackdropProps = BasePreviewCard.Backdrop.Props;

export function PreviewCardBackdrop({ className, ...props }: PreviewCardBackdropProps) {
  return (
    <BasePreviewCard.Backdrop
      {...props}
      data-slot="preview-card-backdrop"
      className={mergeStateClassName<BasePreviewCard.Backdrop.State>(
        styles.backdrop(),
        className,
      )}
    />
  );
}

export type PreviewCardPositionerState = BasePreviewCard.Positioner.State;
export type PreviewCardPositionerProps = BasePreviewCard.Positioner.Props;

export function PreviewCardPositioner({
  className,
  sideOffset = 8,
  ...props
}: PreviewCardPositionerProps) {
  return (
    <BasePreviewCard.Positioner
      {...props}
      data-slot="preview-card-positioner"
      sideOffset={sideOffset}
      className={mergeStateClassName<BasePreviewCard.Positioner.State>(
        styles.positioner(),
        className,
      )}
    />
  );
}

export type PreviewCardPopupState = BasePreviewCard.Popup.State;
export type PreviewCardPopupProps = BasePreviewCard.Popup.Props &
  VariantProps<typeof previewCardVariants>;

export function PreviewCardPopup({
  appearance,
  className,
  ...props
}: PreviewCardPopupProps) {
  return (
    <BasePreviewCard.Popup
      {...props}
      data-slot="preview-card-popup"
      data-appearance={appearance ?? 'raised'}
      className={mergeStateClassName<BasePreviewCard.Popup.State>(
        previewCardVariants({ appearance }).popup(),
        className,
      )}
    />
  );
}

export type PreviewCardArrowState = BasePreviewCard.Arrow.State;
export type PreviewCardArrowProps = BasePreviewCard.Arrow.Props;

export function PreviewCardArrow({
  children,
  className,
  ...props
}: PreviewCardArrowProps) {
  return (
    <BasePreviewCard.Arrow
      {...props}
      data-slot="preview-card-arrow"
      className={mergeStateClassName<BasePreviewCard.Arrow.State>(
        styles.arrow(),
        className,
      )}
    >
      {children === undefined ? (
        <svg
          data-slot="preview-card-arrow-shape"
          aria-hidden="true"
          width="12"
          height="6"
          viewBox="0 0 12 6"
          fill="none"
        >
          <path d="M0 6 4.95 1.05a1.5 1.5 0 0 1 2.1 0L12 6Z" fill="currentColor" />
          <path
            d="M0 6 4.95 1.05a1.5 1.5 0 0 1 2.1 0L12 6"
            stroke="var(--preview-card-outline)"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        children
      )}
    </BasePreviewCard.Arrow>
  );
}

export type PreviewCardViewportState = BasePreviewCard.Viewport.State;
export type PreviewCardViewportProps = BasePreviewCard.Viewport.Props;

export function PreviewCardViewport({ className, ...props }: PreviewCardViewportProps) {
  return (
    <BasePreviewCard.Viewport
      {...props}
      data-slot="preview-card-viewport"
      className={mergeStateClassName<BasePreviewCard.Viewport.State>(
        styles.viewport(),
        className,
      )}
    />
  );
}

export type PreviewCardContentProps = PreviewCardPopupProps & {
  /** Replaces the default arrow. Pass `null` to hide it. */
  arrow?: React.ReactNode;
  arrowProps?: Omit<PreviewCardArrowProps, 'children'>;
  container?: PreviewCardPortalProps['container'];
  align?: PreviewCardPositionerProps['align'];
  alignOffset?: PreviewCardPositionerProps['alignOffset'];
  side?: PreviewCardPositionerProps['side'];
  sideOffset?: PreviewCardPositionerProps['sideOffset'];
  portalProps?: Omit<PreviewCardPortalProps, 'children' | 'container'>;
  positionerProps?: Omit<
    PreviewCardPositionerProps,
    'align' | 'alignOffset' | 'children' | 'side' | 'sideOffset'
  >;
};

export function PreviewCardContent({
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
}: PreviewCardContentProps) {
  return (
    <PreviewCardPortal {...portalProps} container={container}>
      <PreviewCardPositioner
        {...positionerProps}
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
      >
        <PreviewCardPopup {...popupProps}>
          {children}
          {arrow === undefined ? <PreviewCardArrow {...arrowProps} /> : arrow}
        </PreviewCardPopup>
      </PreviewCardPositioner>
    </PreviewCardPortal>
  );
}
