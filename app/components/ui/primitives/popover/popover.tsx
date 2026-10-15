import { Popover as BasePopover } from '@base-ui/react/popover';
import { XIcon } from 'lucide-react';
import * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { buttonVariants } from '~/components/ui/primitives/button';
import { mergeStateClassName } from '~/components/utils/merge-state-class-name';
import { useUiTranslation } from '~/lib/i18n';

import { popoverVariants } from './popover.variants';
import {
  PopoverSpotlightContext,
  usePopoverElementRef,
  usePopoverSpotlight,
} from './popover-spotlight';

const styles = popoverVariants();

type PopoverButtonVariants = Omit<VariantProps<typeof buttonVariants>, 'loading'>;

export type PopoverState = BasePopover.Root.State;
export type PopoverActions = BasePopover.Root.Actions;
export type PopoverChangeEventReason = BasePopover.Root.ChangeEventReason;
export type PopoverChangeEventDetails = BasePopover.Root.ChangeEventDetails;
export type PopoverHandle<Payload = unknown> = BasePopover.Handle<Payload>;

export const createPopoverHandle = BasePopover.createHandle;

export type PopoverProps<Payload = unknown> = BasePopover.Root.Props<Payload>;

export function Popover<Payload = unknown>(
  props: PopoverProps<Payload>,
): React.JSX.Element {
  const [popup, setPopup] = React.useState<HTMLElement | null>(null);
  const spotlight = React.useMemo(() => ({ popup, setPopup }), [popup]);

  return (
    <PopoverSpotlightContext.Provider value={spotlight}>
      <BasePopover.Root<Payload> {...props} />
    </PopoverSpotlightContext.Provider>
  );
}

export type PopoverTriggerState = BasePopover.Trigger.State;
export type PopoverTriggerProps<Payload = unknown> = BasePopover.Trigger.Props<Payload> &
  PopoverButtonVariants;

export function PopoverTrigger<Payload = unknown>({
  appearance,
  className,
  size,
  tone,
  iconOnly,
  ...props
}: PopoverTriggerProps<Payload>) {
  return (
    <BasePopover.Trigger<Payload>
      {...props}
      data-slot="popover-trigger"
      className={mergeStateClassName<BasePopover.Trigger.State>(
        buttonVariants({ appearance, size, tone, iconOnly }).base(),
        className,
      )}
    />
  );
}

export type PopoverPortalState = BasePopover.Portal.State;
export type PopoverPortalProps = BasePopover.Portal.Props;

export function PopoverPortal({ className, ...props }: PopoverPortalProps) {
  return (
    <BasePopover.Portal
      {...props}
      data-slot="popover-portal"
      className={mergeStateClassName<BasePopover.Portal.State>(
        styles.portal(),
        className,
      )}
    />
  );
}

export type PopoverBackdropState = BasePopover.Backdrop.State;
export type PopoverTriggerHighlightOptions = {
  /** Extra space around the trigger in CSS pixels. Zero fits its bounds. @default 4 */
  padding?: number;
};

export type PopoverBackdropProps = BasePopover.Backdrop.Props & {
  /** Keeps the active trigger clear through a rounded cutout in the backdrop. @default false */
  highlightTrigger?: boolean | PopoverTriggerHighlightOptions;
};

export function PopoverBackdrop({
  className,
  highlightTrigger = false,
  ref,
  style,
  ...props
}: PopoverBackdropProps) {
  const spotlight = React.useContext(PopoverSpotlightContext);
  const [backdrop, setBackdrop] = React.useState<HTMLElement | null>(null);
  const mergedRef = usePopoverElementRef(ref, setBackdrop);
  const padding =
    typeof highlightTrigger === 'object' ? (highlightTrigger.padding ?? 4) : 4;
  const clipPath = usePopoverSpotlight(
    backdrop,
    spotlight?.popup ?? null,
    Boolean(highlightTrigger),
    Number.isFinite(padding) ? Math.max(0, padding) : 4,
  );

  return (
    <BasePopover.Backdrop
      {...props}
      data-slot="popover-backdrop"
      ref={mergedRef}
      style={(state) => {
        const callerStyle = typeof style === 'function' ? style(state) : style;
        return clipPath ? { ...callerStyle, clipPath } : callerStyle;
      }}
      className={mergeStateClassName<BasePopover.Backdrop.State>(
        styles.backdrop(),
        className,
      )}
    />
  );
}

export type PopoverPositionerState = BasePopover.Positioner.State;
export type PopoverPositionerProps = BasePopover.Positioner.Props;

export function PopoverPositioner({
  className,
  sideOffset = 8,
  ...props
}: PopoverPositionerProps) {
  return (
    <BasePopover.Positioner
      {...props}
      data-slot="popover-positioner"
      sideOffset={sideOffset}
      className={mergeStateClassName<BasePopover.Positioner.State>(
        styles.positioner(),
        className,
      )}
    />
  );
}

export type PopoverPopupState = BasePopover.Popup.State;
export type PopoverPopupProps = BasePopover.Popup.Props &
  VariantProps<typeof popoverVariants>;

export function PopoverPopup({
  appearance,
  className,
  ref,
  ...props
}: PopoverPopupProps) {
  const spotlight = React.useContext(PopoverSpotlightContext);
  const mergedRef = usePopoverElementRef(ref, spotlight?.setPopup);

  return (
    <BasePopover.Popup
      {...props}
      data-slot="popover-popup"
      ref={mergedRef}
      data-appearance={appearance ?? 'raised'}
      className={mergeStateClassName<BasePopover.Popup.State>(
        popoverVariants({ appearance }).popup(),
        className,
      )}
    />
  );
}

export type PopoverArrowState = BasePopover.Arrow.State;
export type PopoverArrowProps = BasePopover.Arrow.Props;

export function PopoverArrow({ children, className, ...props }: PopoverArrowProps) {
  return (
    <BasePopover.Arrow
      {...props}
      data-slot="popover-arrow"
      className={mergeStateClassName<BasePopover.Arrow.State>(styles.arrow(), className)}
    >
      {children === undefined ? (
        <svg
          data-slot="popover-arrow-shape"
          aria-hidden="true"
          width="12"
          height="6"
          viewBox="0 0 12 6"
          fill="none"
        >
          <path d="M0 6 4.95 1.05a1.5 1.5 0 0 1 2.1 0L12 6Z" fill="currentColor" />
          <path
            d="M0 6 4.95 1.05a1.5 1.5 0 0 1 2.1 0L12 6"
            stroke="var(--popover-outline)"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        children
      )}
    </BasePopover.Arrow>
  );
}

export type PopoverViewportState = BasePopover.Viewport.State;
export type PopoverViewportProps = BasePopover.Viewport.Props;

export function PopoverViewport({ className, ...props }: PopoverViewportProps) {
  return (
    <BasePopover.Viewport
      {...props}
      data-slot="popover-viewport"
      className={mergeStateClassName<BasePopover.Viewport.State>(
        styles.viewport(),
        className,
      )}
    />
  );
}

export type PopoverContentProps = PopoverPopupProps & {
  /** Replaces the default arrow. Pass `null` to hide it. */
  arrow?: React.ReactNode;
  arrowProps?: Omit<PopoverArrowProps, 'children'>;
  container?: PopoverPortalProps['container'];
  align?: PopoverPositionerProps['align'];
  alignOffset?: PopoverPositionerProps['alignOffset'];
  side?: PopoverPositionerProps['side'];
  sideOffset?: PopoverPositionerProps['sideOffset'];
  portalProps?: Omit<PopoverPortalProps, 'children' | 'container'>;
  positionerProps?: Omit<
    PopoverPositionerProps,
    'align' | 'alignOffset' | 'children' | 'side' | 'sideOffset'
  >;
};

export function PopoverContent({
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
}: PopoverContentProps) {
  return (
    <PopoverPortal {...portalProps} container={container}>
      <PopoverPositioner
        {...positionerProps}
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
      >
        <PopoverPopup {...popupProps}>
          {children}
          {arrow === undefined ? <PopoverArrow {...arrowProps} /> : arrow}
        </PopoverPopup>
      </PopoverPositioner>
    </PopoverPortal>
  );
}

export type PopoverHeaderProps = React.ComponentPropsWithoutRef<'div'>;

export function PopoverHeader({ className, ...props }: PopoverHeaderProps) {
  return (
    <div {...props} data-slot="popover-header" className={styles.header({ className })} />
  );
}

export type PopoverTitleState = BasePopover.Title.State;
export type PopoverTitleProps = BasePopover.Title.Props;

export function PopoverTitle({ className, ...props }: PopoverTitleProps) {
  return (
    <BasePopover.Title
      {...props}
      data-slot="popover-title"
      className={mergeStateClassName<BasePopover.Title.State>(styles.title(), className)}
    />
  );
}

export type PopoverDescriptionState = BasePopover.Description.State;
export type PopoverDescriptionProps = BasePopover.Description.Props;

export function PopoverDescription({ className, ...props }: PopoverDescriptionProps) {
  return (
    <BasePopover.Description
      {...props}
      data-slot="popover-description"
      className={mergeStateClassName<BasePopover.Description.State>(
        styles.description(),
        className,
      )}
    />
  );
}

export type PopoverBodyProps = React.ComponentPropsWithoutRef<'div'>;

export function PopoverBody({ className, ...props }: PopoverBodyProps) {
  return (
    <div {...props} data-slot="popover-body" className={styles.body({ className })} />
  );
}

export type PopoverFooterProps = React.ComponentPropsWithoutRef<'div'>;

export function PopoverFooter({ className, ...props }: PopoverFooterProps) {
  return (
    <div {...props} data-slot="popover-footer" className={styles.footer({ className })} />
  );
}

export type PopoverCloseState = BasePopover.Close.State;
export type PopoverCloseProps = BasePopover.Close.Props & PopoverButtonVariants;

export function PopoverClose({
  appearance,
  className,
  size,
  tone,
  iconOnly,
  ...props
}: PopoverCloseProps) {
  return (
    <BasePopover.Close
      {...props}
      data-slot="popover-close"
      className={mergeStateClassName<BasePopover.Close.State>(
        buttonVariants({ appearance, size, tone, iconOnly }).base(),
        className,
      )}
    />
  );
}

export type PopoverCloseButtonProps = BasePopover.Close.Props & {
  /** Accessible name used when the default icon is rendered. */
  label?: string;
};

export function PopoverCloseButton({
  children,
  className,
  label,
  ...props
}: PopoverCloseButtonProps) {
  const ui = useUiTranslation();
  return (
    <BasePopover.Close
      {...props}
      data-slot="popover-close-button"
      className={mergeStateClassName<BasePopover.Close.State>(
        styles.closeButton(),
        className,
      )}
    >
      {children === undefined ? (
        <>
          <XIcon aria-hidden="true" />
          <span className="sr-only">{label ?? ui('shared.close')}</span>
        </>
      ) : (
        children
      )}
    </BasePopover.Close>
  );
}
