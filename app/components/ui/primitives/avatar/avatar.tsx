import { Avatar as BaseAvatar } from '@base-ui/react/avatar';
import { useRender } from '@base-ui/react/use-render';
import * as React from 'react';
import { Blurhash } from 'react-blurhash';
import { cn, type VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components/utils/merge-state-class-name';

import { avatarVariants } from './avatar.variants';

const avatarStyles = avatarVariants();

export type AvatarState = BaseAvatar.Root.State;
export type AvatarImageState = BaseAvatar.Image.State;
export type AvatarFallbackState = BaseAvatar.Fallback.State;
export type ImageLoadingStatus = BaseAvatar.Root.State['imageLoadingStatus'];

export type AvatarRootProps = React.ComponentProps<typeof BaseAvatar.Root> &
  VariantProps<typeof avatarVariants>;

export function AvatarRoot({ className, size, ...props }: AvatarRootProps) {
  return (
    <BaseAvatar.Root
      {...props}
      data-slot="avatar"
      className={mergeStateClassName<BaseAvatar.Root.State>(
        avatarVariants({ size }).root(),
        className,
      )}
    />
  );
}

export type AvatarImageProps = React.ComponentProps<typeof BaseAvatar.Image>;

export function AvatarImage({ className, ...props }: AvatarImageProps) {
  return (
    <BaseAvatar.Image
      {...props}
      data-slot="avatar-image"
      className={mergeStateClassName<BaseAvatar.Image.State>(
        avatarStyles.image(),
        className,
      )}
    />
  );
}

export type AvatarFallbackProps = React.ComponentProps<typeof BaseAvatar.Fallback>;

export function AvatarFallback({ className, ...props }: AvatarFallbackProps) {
  return (
    <BaseAvatar.Fallback
      {...props}
      data-slot="avatar-fallback"
      className={mergeStateClassName<BaseAvatar.Fallback.State>(
        avatarStyles.fallback(),
        className,
      )}
    />
  );
}

// Base UI removes its fallback as soon as loading finishes. Keep an underlay
// until the image has faded in so that the root background never flashes through.
function AvatarImageUnderlay({
  imageLoadingStatus,
  delay = 0,
  className,
  style,
  render,
  ref,
  ...props
}: AvatarFallbackProps & AvatarFallbackState) {
  const [delayPassed, setDelayPassed] = React.useState(delay === 0);

  React.useEffect(() => {
    const timeout = window.setTimeout(() => setDelayPassed(true), delay);
    return () => window.clearTimeout(timeout);
  }, [delay]);

  const state = { imageLoadingStatus };
  const underlayClassName = mergeStateClassName(
    cn(avatarStyles.fallback(), avatarStyles.underlay()),
    className,
  );

  return useRender({
    defaultTagName: 'span',
    render,
    ref,
    state,
    stateAttributesMapping: { imageLoadingStatus: () => null },
    enabled: delay === 0 || delayPassed,
    props: {
      ...props,
      'data-slot': 'avatar-fallback',
      'data-loaded': imageLoadingStatus === 'loaded' ? '' : undefined,
      'aria-hidden': imageLoadingStatus === 'loaded' || props['aria-hidden'],
      className:
        typeof underlayClassName === 'function'
          ? underlayClassName(state)
          : underlayClassName,
      style: typeof style === 'function' ? style(state) : style,
    },
  });
}

type AvatarImageConvenienceProps = Pick<
  AvatarImageProps,
  'alt' | 'height' | 'onLoadingStatusChange' | 'src' | 'width'
>;

export type AvatarProps = Omit<AvatarRootProps, 'children'> &
  AvatarImageConvenienceProps &
  Pick<AvatarFallbackProps, 'delay'> & {
    fallback: React.ReactNode;
    imageProps?: Omit<AvatarImageProps, keyof AvatarImageConvenienceProps>;
    fallbackProps?: Omit<AvatarFallbackProps, 'children' | 'delay'>;
  };

export function Avatar({
  className,
  size,
  onLoadingStatusChange,
  src,
  alt,
  width,
  height,
  delay,
  fallback,
  imageProps,
  fallbackProps,
  ...props
}: AvatarProps) {
  const [imageLoadingStatus, setImageLoadingStatus] =
    React.useState<ImageLoadingStatus>('idle');

  const handleLoadingStatusChange = React.useCallback(
    (status: ImageLoadingStatus) => {
      setImageLoadingStatus(status);
      onLoadingStatusChange?.(status);
    },
    [onLoadingStatusChange],
  );

  return (
    <AvatarRoot {...props} className={className} size={size}>
      <AvatarImage
        keepMounted
        {...imageProps}
        className={mergeStateClassName(avatarStyles.imageReveal(), imageProps?.className)}
        onLoadingStatusChange={handleLoadingStatusChange}
        src={src}
        alt={alt}
        width={width}
        height={height}
      />
      <AvatarImageUnderlay
        {...fallbackProps}
        delay={delay}
        imageLoadingStatus={imageLoadingStatus}
      >
        {fallback}
      </AvatarImageUnderlay>
    </AvatarRoot>
  );
}

export type AvatarBlurhashProps = Omit<
  React.ComponentProps<typeof Blurhash>,
  'aria-hidden' | 'height' | 'width'
>;

export function AvatarBlurhash({ className, ...props }: AvatarBlurhashProps) {
  return (
    <Blurhash
      {...props}
      aria-hidden="true"
      data-slot="avatar-blurhash"
      width="100%"
      height="100%"
      className={cn(avatarStyles.blurhash(), className)}
    />
  );
}
