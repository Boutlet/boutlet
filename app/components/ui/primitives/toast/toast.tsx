import { Toast as BaseToast } from '@base-ui/react/toast';
import { CircleCheckIcon, XIcon } from 'lucide-react';
import * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components/utils/merge-state-class-name';
import { useUiTranslation } from '~/lib/i18n';

import { toastVariants } from './toast.variants';
import {
  type ToastData,
  toastManager,
  type ToastObject,
  useToast,
} from './toast-manager';

const styles = toastVariants();

type ToastVariantProps = VariantProps<typeof toastVariants>;
type ToastSizeProps = Pick<ToastVariantProps, 'size'>;
type ToastTone = NonNullable<ToastVariantProps['tone']>;

function getToastTypeTone(type: ToastObject['type']): ToastTone | undefined {
  return type === 'success' ? 'success' : undefined;
}

function getToastTypeIcon(type: ToastObject['type']) {
  return type === 'success' ? <CircleCheckIcon aria-hidden="true" /> : undefined;
}

export type ToastProviderState = BaseToast.Provider.State;
export type ToastProviderProps = BaseToast.Provider.Props &
  ToastVariantProps & {
    /** Props for the generated list. */
    listProps?: Omit<ToastListProps, 'appearance' | 'layout' | 'size' | 'tone'>;
    /** Props for the generated portal. */
    portalProps?: Omit<ToastPortalProps, 'children'>;
    /** Set to false when composing Portal, Viewport, and List manually. */
    renderViewport?: boolean;
    /** Uses the shared app manager when no `toastManager` is supplied. */
    useGlobalManager?: boolean;
    /** Props for the generated viewport. */
    viewportProps?: Omit<ToastViewportProps, 'children' | 'layout'>;
  };

export function ToastProvider({
  appearance,
  children,
  layout = 'stacked',
  listProps,
  portalProps,
  renderViewport = true,
  size,
  toastManager: manager,
  tone,
  useGlobalManager = true,
  viewportProps,
  ...props
}: ToastProviderProps) {
  return (
    <BaseToast.Provider
      {...props}
      toastManager={manager ?? (useGlobalManager ? toastManager : undefined)}
    >
      {children}
      {renderViewport && (
        <ToastPortal {...portalProps}>
          <ToastViewport {...viewportProps} layout={layout}>
            <ToastList
              {...listProps}
              appearance={appearance}
              layout={layout}
              size={size}
              tone={tone}
            />
          </ToastViewport>
        </ToastPortal>
      )}
    </BaseToast.Provider>
  );
}

export type ToastPortalState = BaseToast.Portal.State;
export type ToastPortalProps = BaseToast.Portal.Props;

export function ToastPortal({ className, ...props }: ToastPortalProps) {
  return <BaseToast.Portal {...props} data-slot="toast-portal" className={className} />;
}

export type ToastViewportState = BaseToast.Viewport.State;
export type ToastViewportProps = BaseToast.Viewport.Props &
  Pick<ToastVariantProps, 'layout'>;

export function ToastViewport({
  className,
  layout = 'stacked',
  ...props
}: ToastViewportProps) {
  const ui = useUiTranslation();
  return (
    <BaseToast.Viewport
      aria-label={ui('shared.notifications')}
      {...props}
      data-slot="toast-viewport"
      data-layout={layout}
      className={mergeStateClassName<BaseToast.Viewport.State>(
        toastVariants({ layout }).viewport(),
        className,
      )}
    />
  );
}

export type ToastRootState = BaseToast.Root.State;
export type ToastRootToastObject<Data extends object = ToastData> =
  BaseToast.Root.ToastObject<Data>;
export type ToastRootProps = Omit<BaseToast.Root.Props, 'toast'> &
  ToastVariantProps & {
    toast: ToastObject;
  };

export function ToastRoot({
  appearance,
  className,
  layout,
  size,
  toast,
  tone,
  ...props
}: ToastRootProps) {
  const visual = toast.data?.bui;
  const resolvedAppearance = appearance ?? visual?.appearance;
  const resolvedSize = size ?? visual?.size;
  const resolvedTone = tone ?? visual?.tone ?? getToastTypeTone(toast.type);
  const updateAnimationClassName =
    toast.updateKey > 0
      ? toast.updateKey % 2 === 0
        ? 'animate-[bui-toast-pulse-even_280ms_ease] motion-reduce:animate-none'
        : 'animate-[bui-toast-pulse-odd_280ms_ease] motion-reduce:animate-none'
      : undefined;

  return (
    <BaseToast.Root
      {...props}
      toast={toast}
      data-slot="toast-root"
      data-appearance={resolvedAppearance ?? 'soft'}
      data-layout={layout ?? 'stacked'}
      data-size={resolvedSize ?? 'md'}
      data-tone={resolvedTone ?? 'neutral'}
      className={mergeStateClassName<BaseToast.Root.State>(
        toastVariants({
          appearance: resolvedAppearance,
          layout,
          size: resolvedSize,
          tone: resolvedTone,
        }).root({ className: updateAnimationClassName }),
        className,
      )}
    />
  );
}

export type ToastContentState = BaseToast.Content.State;
export type ToastContentProps = BaseToast.Content.Props & ToastSizeProps;

export function ToastContent({ className, size, ...props }: ToastContentProps) {
  return (
    <BaseToast.Content
      {...props}
      data-slot="toast-content"
      className={mergeStateClassName<BaseToast.Content.State>(
        toastVariants({ size }).content(),
        className,
      )}
    />
  );
}

export type ToastTitleState = BaseToast.Title.State;
export type ToastTitleProps = BaseToast.Title.Props & ToastSizeProps;

export function ToastTitle({ className, size, ...props }: ToastTitleProps) {
  return (
    <BaseToast.Title
      {...props}
      data-slot="toast-title"
      className={mergeStateClassName<BaseToast.Title.State>(
        toastVariants({ size }).title(),
        className,
      )}
    />
  );
}

export type ToastDescriptionState = BaseToast.Description.State;
export type ToastDescriptionProps = BaseToast.Description.Props & ToastSizeProps;

export function ToastDescription({ className, size, ...props }: ToastDescriptionProps) {
  return (
    <BaseToast.Description
      {...props}
      data-slot="toast-description"
      className={mergeStateClassName<BaseToast.Description.State>(
        toastVariants({ size }).description(),
        className,
      )}
    />
  );
}

export type ToastActionState = BaseToast.Action.State;
export type ToastActionProps = BaseToast.Action.Props & ToastSizeProps;

export function ToastAction({ className, size, ...props }: ToastActionProps) {
  return (
    <BaseToast.Action
      {...props}
      data-slot="toast-action"
      className={mergeStateClassName<BaseToast.Action.State>(
        toastVariants({ size }).action(),
        className,
      )}
    />
  );
}

export type ToastCloseState = BaseToast.Close.State;
export type ToastCloseProps = BaseToast.Close.Props &
  ToastSizeProps & {
    /** Accessible name used when the default icon is rendered. */
    label?: string;
  };

export function ToastClose({
  children,
  className,
  label,
  size,
  ...props
}: ToastCloseProps) {
  const ui = useUiTranslation();
  return (
    <BaseToast.Close
      {...props}
      data-slot="toast-close"
      className={mergeStateClassName<BaseToast.Close.State>(
        toastVariants({ size }).close(),
        className,
      )}
    >
      {children === undefined ? (
        <>
          <XIcon aria-hidden="true" />
          <span className="sr-only">{label ?? ui('shared.dismissNotification')}</span>
        </>
      ) : (
        children
      )}
    </BaseToast.Close>
  );
}

export type ToastPositionerState = BaseToast.Positioner.State;
export type ToastPositionerProps = BaseToast.Positioner.Props;

export function ToastPositioner({ className, ...props }: ToastPositionerProps) {
  return (
    <BaseToast.Positioner
      {...props}
      data-slot="toast-positioner"
      className={mergeStateClassName<BaseToast.Positioner.State>(
        styles.positioner(),
        className,
      )}
    />
  );
}

export type ToastArrowState = BaseToast.Arrow.State;
export type ToastArrowProps = BaseToast.Arrow.Props;

export function ToastArrow({ children, className, ...props }: ToastArrowProps) {
  return (
    <BaseToast.Arrow
      {...props}
      data-slot="toast-arrow"
      className={mergeStateClassName<BaseToast.Arrow.State>(styles.arrow(), className)}
    >
      {children === undefined ? (
        <svg
          data-slot="toast-arrow-shape"
          aria-hidden="true"
          width="12"
          height="6"
          viewBox="0 0 12 6"
          fill="none"
        >
          <path d="M0 6 4.95 1.05a1.5 1.5 0 0 1 2.1 0L12 6Z" fill="currentColor" />
          <path
            d="M0 6 4.95 1.05a1.5 1.5 0 0 1 2.1 0L12 6"
            stroke="var(--toast-border)"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : (
        children
      )}
    </BaseToast.Arrow>
  );
}

export type ToastIconProps = React.ComponentPropsWithoutRef<'div'> & ToastSizeProps;

export function ToastIcon({ className, size, ...props }: ToastIconProps) {
  return (
    <div
      {...props}
      data-slot="toast-icon"
      className={toastVariants({ size }).icon({ className })}
    />
  );
}

export type ToastTextProps = React.ComponentPropsWithoutRef<'div'> & ToastSizeProps;

export function ToastText({ className, size, ...props }: ToastTextProps) {
  return (
    <div
      {...props}
      data-slot="toast-text"
      className={toastVariants({ size }).text({ className })}
    />
  );
}

export type ToastListProps = ToastVariantProps & {
  /** Adds an accessible close button to every rendered toast. */
  showCloseButton?: boolean;
  swipeDirection?: ToastRootProps['swipeDirection'];
};

export function ToastList({
  appearance,
  layout = 'stacked',
  showCloseButton = true,
  size,
  swipeDirection = ['down', 'right'],
  tone,
}: ToastListProps) {
  const { toasts } = useToast();

  return toasts.map((toast) => {
    const visual = toast.data?.bui;
    const resolvedAppearance = visual?.appearance ?? appearance;
    const resolvedSize = visual?.size ?? size;
    const resolvedTone = visual?.tone ?? getToastTypeTone(toast.type) ?? tone;
    const hasExplicitIcon =
      visual !== undefined && Object.prototype.hasOwnProperty.call(visual, 'icon');
    const resolvedIcon = hasExplicitIcon ? visual.icon : getToastTypeIcon(toast.type);
    const actionProps = toast.actionProps;
    const actionClassName = actionProps?.className;
    const actionChildren = actionProps?.children;
    const toastContent = (
      <ToastRoot
        toast={toast}
        appearance={resolvedAppearance}
        layout={layout}
        size={resolvedSize}
        tone={resolvedTone}
        swipeDirection={swipeDirection}
      >
        {layout === 'anchored' && <ToastArrow />}
        <ToastContent size={resolvedSize}>
          {resolvedIcon && <ToastIcon size={resolvedSize}>{resolvedIcon}</ToastIcon>}
          <ToastText size={resolvedSize}>
            <ToastTitle size={resolvedSize} />
            <ToastDescription size={resolvedSize} />
          </ToastText>
          {actionProps && (
            <ToastAction {...actionProps} className={actionClassName} size={resolvedSize}>
              {actionChildren}
            </ToastAction>
          )}
          {showCloseButton && <ToastClose size={resolvedSize} />}
        </ToastContent>
      </ToastRoot>
    );

    if (layout === 'anchored') {
      return (
        <ToastPositioner key={toast.id} toast={toast}>
          {toastContent}
        </ToastPositioner>
      );
    }

    return <React.Fragment key={toast.id}>{toastContent}</React.Fragment>;
  });
}
