import { Avatar as BaseAvatar } from '@base-ui/react/avatar';
import type * as React from 'react';
import { Blurhash } from 'react-blurhash';
import { cn, type VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import { avatarVariants } from './avatar.variants';

const avatarStyles = avatarVariants();

export type AvatarState = BaseAvatar.Root.State;
export type AvatarImageState = BaseAvatar.Image.State;
export type AvatarFallbackState = BaseAvatar.Fallback.State;
export type ImageLoadingStatus = BaseAvatar.Root.State['imageLoadingStatus'];

export type AvatarProps = React.ComponentProps<typeof BaseAvatar.Root> &
  VariantProps<typeof avatarVariants>;

export function Avatar({ className, size, ...props }: AvatarProps) {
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
