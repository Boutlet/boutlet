import { NavigationMenu as BaseNavigationMenu } from '@base-ui-components/react/navigation-menu';
import { cva } from 'class-variance-authority';
import * as React from 'react';
import { IoIosArrowDown } from 'react-icons/io';

import { cn } from '~/lib/utils';

function NavigationMenu({
  className,
  children,
  align,
  sideOffset,
  ...props
}: React.ComponentProps<typeof BaseNavigationMenu.Root> & {
  align?: 'center' | 'start' | 'end';
  sideOffset?: number;
}) {
  return (
    <BaseNavigationMenu.Root
      data-slot="navigation-menu"
      className={cn('min-w-max', className)}
      {...props}
    >
      {children}
      <NavigationMenuViewport align={align} sideOffset={sideOffset} />
    </BaseNavigationMenu.Root>
  );
}

function NavigationMenuList({
  className,
  ...props
}: React.ComponentProps<typeof BaseNavigationMenu.List>) {
  return (
    <BaseNavigationMenu.List
      data-slot="navigation-menu-list"
      className={cn('relative flex items-center justify-center gap-1', className)}
      {...props}
    />
  );
}

function NavigationMenuItem({
  ...props
}: React.ComponentProps<typeof BaseNavigationMenu.Item>) {
  return <BaseNavigationMenu.Item data-slot="navigation-menu-item" {...props} />;
}

function NavigationMenuIcon({
  ...props
}: React.ComponentProps<typeof BaseNavigationMenu.Icon>) {
  return <BaseNavigationMenu.Icon data-slot="navigation-menu-icon" {...props} />;
}

const navigationMenuTriggerStyle = cva(
  "inline-flex h-9 w-max shrink-0 items-center justify-center gap-1.5 rounded-md bg-background px-4 py-2 text-sm font-medium no-underline transition-[color,box-shadow] outline-none select-none hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-1 disabled:pointer-events-none disabled:opacity-50 data-[popup-open]:bg-accent/50 data-[popup-open]:text-accent-foreground data-[popup-open]:hover:bg-accent data-[popup-open]:focus:bg-accent [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3",
);

function NavigationMenuTrigger({
  className,
  children,
  hoverBgEffect = false,
  hoverRotateEffect = false,
  ...props
}: React.ComponentProps<typeof BaseNavigationMenu.Trigger> & {
  hoverBgEffect?: boolean;
  hoverRotateEffect?: boolean;
}) {
  return (
    <BaseNavigationMenu.Trigger
      data-slot="navigation-menu-trigger"
      className={cn(
        "inline-flex h-9 w-max shrink-0 items-center justify-center gap-1.5 rounded-md px-4 py-2 text-sm font-medium no-underline transition-[color,box-shadow] outline-none select-none hover:text-accent-foreground focus:text-accent-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-1 disabled:pointer-events-none disabled:opacity-50 data-[popup-open]:text-accent-foreground [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3",
        {
          'bg-background hover:bg-accent focus:bg-accent data-[popup-open]:bg-accent/50 data-[popup-open]:hover:bg-accent data-[popup-open]:focus:bg-accent':
            hoverBgEffect,
        },
        className,
      )}
      {...props}
    >
      {children}
      <NavigationMenuIcon
        className={cn({
          'transition-transform duration-300 data-[popup-open]:rotate-180':
            hoverRotateEffect,
        })}
      >
        <IoIosArrowDown aria-hidden="true" className="p-[1px]" />
      </NavigationMenuIcon>
    </BaseNavigationMenu.Trigger>
  );
}

function NavigationMenuArrow({
  ...props
}: React.ComponentProps<typeof BaseNavigationMenu.Arrow>) {
  return <BaseNavigationMenu.Arrow data-slot="navigation-menu-arrow" {...props} />;
}

function NavigationMenuContent({
  className,
  ...props
}: React.ComponentProps<typeof BaseNavigationMenu.Content>) {
  return (
    <BaseNavigationMenu.Content
      data-slot="navigation-menu-content"
      className={cn('w-[calc(100vw-32px)] p-5 md:w-100', className)}
      {...props}
    />
  );
}

function NavigationMenuLink({
  className,
  ...props
}: React.ComponentProps<typeof BaseNavigationMenu.Link>) {
  return (
    <BaseNavigationMenu.Link
      data-slot="navigation-menu-link"
      className={cn(
        "flex flex-col gap-1 rounded-sm p-2 text-sm transition-all outline-none hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-1 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

function NavigationMenuViewport({
  className,
  align = 'center',
  sideOffset = 8,
  ...props
}: React.ComponentProps<typeof BaseNavigationMenu.Popup> & {
  align?: 'center' | 'start' | 'end';
  sideOffset?: number;
}) {
  return (
    <BaseNavigationMenu.Portal data-slot="navigation-menu-portal">
      <BaseNavigationMenu.Positioner
        sideOffset={sideOffset}
        align={align}
        collisionPadding={{ top: 8, bottom: 8, left: 16, right: 16 }}
        className="h-[var(--positioner-height)] w-[var(--positioner-width)] max-w-[var(--available-width)] origin-[var(--transform-origin)] duration-300"
        data-slot="navigation-menu-positioner"
      >
        <BaseNavigationMenu.Popup
          className={cn(
            'h-[var(--popup-height)] w-[var(--popup-width)] origin-[var(--transform-origin)] overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md',
            'transition-[opacity,transform,width,height,scale,translate] duration-100 data-[ending-style]:scale-90 data-[ending-style]:opacity-0 data-[starting-style]:scale-90 data-[starting-style]:opacity-0',
            className,
          )}
          data-slot="navigation-menu-popup"
          {...props}
        >
          <NavigationMenuArrow className="flex transition-[left] duration-150 data-[side=bottom]:top-[-8px] data-[side=left]:right-[-13px] data-[side=left]:rotate-90 data-[side=right]:left-[-13px] data-[side=right]:-rotate-90 data-[side=top]:bottom-[-8px] data-[side=top]:rotate-180">
            <svg width="20" height="10" viewBox="0 0 20 10" fill="none">
              <path
                d="M9.66437 2.60207L4.80758 6.97318C4.07308 7.63423 3.11989 8 2.13172 8H0V9H20V8H18.5349C17.5468 8 16.5936 7.63423 15.8591 6.97318L11.0023 2.60207C10.622 2.2598 10.0447 2.25979 9.66437 2.60207Z"
                className="fill-popover"
              />
              <path
                d="M10.3333 3.34539L5.47654 7.71648C4.55842 8.54279 3.36693 9 2.13172 9H0V8H2.13172C3.11989 8 4.07308 7.63423 4.80758 6.97318L9.66437 2.60207C10.0447 2.25979 10.622 2.2598 11.0023 2.60207L15.8591 6.97318C16.5936 7.63423 17.5468 8 18.5349 8H20V9H18.5349C17.2998 9 16.1083 8.54278 15.1901 7.71648L10.3333 3.34539Z"
                className="fill-border"
              />
            </svg>
          </NavigationMenuArrow>
          <BaseNavigationMenu.Viewport data-slot="navigation-menu-viewport" />
        </BaseNavigationMenu.Popup>
      </BaseNavigationMenu.Positioner>
    </BaseNavigationMenu.Portal>
  );
}

export {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
};
