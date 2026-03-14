import { Avatar as AvatarBase } from '@base-ui/react/avatar';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { Blurhash } from 'react-blurhash';

import { cn } from '~/lib/utils';

const avatarVariants = cva('relative flex shrink-0 overflow-hidden rounded-full', {
  variants: {
    size: {
      '2xs': 'size-5 text-xs',
      xs: 'size-6 text-xs',
      sm: 'size-8 text-sm',
      md: 'size-10',
      lg: 'size-12 text-lg',
      xl: 'size-14 text-xl',
      '2xl': 'size-16 text-2xl',
    },
  },
  defaultVariants: {
    size: 'md',
  },
});

function AvatarRoot({
  className,
  size,
  ...props
}: React.ComponentProps<typeof AvatarBase.Root> & VariantProps<typeof avatarVariants>) {
  return (
    <AvatarBase.Root
      data-slot="avatar"
      className={cn(avatarVariants({ size }), className)}
      {...props}
    />
  );
}

function AvatarImage({
  className,
  ...props
}: React.ComponentProps<typeof AvatarBase.Image>) {
  return (
    <AvatarBase.Image
      data-slot="avatar-image"
      className={cn('size-full object-cover', className)}
      {...props}
    />
  );
}

function AvatarFallback({
  className,
  ...props
}: React.ComponentProps<typeof AvatarBase.Fallback>) {
  return (
    <AvatarBase.Fallback
      data-slot="avatar-fallback"
      className={cn(
        'flex size-full items-center justify-center bg-muted select-none',
        className,
      )}
      {...props}
    />
  );
}

type AvatarProps = React.ComponentProps<typeof AvatarBase.Root> &
  VariantProps<typeof avatarVariants> &
  Pick<
    React.ComponentProps<typeof AvatarBase.Image>,
    'onLoadingStatusChange' | 'src' | 'alt' | 'width' | 'height'
  > &
  Pick<React.ComponentProps<typeof AvatarBase.Fallback>, 'delay'> & {
    fallback: React.ReactNode;
  };

function Avatar({
  className,
  size,
  onLoadingStatusChange,
  src,
  alt,
  width,
  height,
  delay,
  fallback,
  ...props
}: AvatarProps) {
  return (
    <AvatarRoot className={className} size={size} {...props}>
      <AvatarImage
        onLoadingStatusChange={onLoadingStatusChange}
        src={src}
        alt={alt}
        width={width}
        height={height}
      />
      <AvatarFallback delay={delay}>{fallback}</AvatarFallback>
    </AvatarRoot>
  );
}

function AvatarBlurhash({ hash, className }: { hash: string; className?: string }) {
  return (
    <div className={cn('h-full w-full overflow-hidden', className)}>
      <Blurhash
        hash={hash}
        width="100%"
        height="100%"
        resolutionX={32}
        resolutionY={32}
        punch={1}
      />
    </div>
  );
}

export { Avatar, AvatarBlurhash, AvatarFallback, AvatarImage, AvatarRoot };
