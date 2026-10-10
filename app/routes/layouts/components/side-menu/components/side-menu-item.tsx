import type { ComponentProps, ComponentType, MouseEventHandler } from 'react';
import { Link } from 'react-router';
import { cn } from 'tailwind-variants';

type SideMenuItemProps = Omit<ComponentProps<'button'>, 'onClick'> & {
  onClick?: MouseEventHandler<HTMLElement>;
  icon: ComponentType<{ className?: string }>;
  label: string;
  isActive?: boolean;
  indicatorLabel?: string;
  href?: string;
};

export default function SideMenuItem({
  icon: Icon,
  label,
  isActive = false,
  indicatorLabel,
  className,
  href,
  ...props
}: SideMenuItemProps) {
  const itemClassName = cn(
    'flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-medium transition-colors outline-none hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus t:h-11 t:gap-3 t:rounded-xl t:px-3 t:text-base',
    isActive ? 'text-foreground' : 'text-muted-foreground',
    className,
  );
  const content = (
    <>
      <span aria-hidden="true" className="relative inline-flex size-4 shrink-0 t:size-5">
        <Icon className="size-full" />
        {indicatorLabel && (
          <span
            data-unread-indicator=""
            className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-brand ring-2 ring-[var(--side-menu-surface,var(--bui-surface))]"
          />
        )}
      </span>
      <span>
        {label}
        {indicatorLabel && <span className="sr-only">{`, ${indicatorLabel}`}</span>}
      </span>
    </>
  );
  if (href)
    return (
      <Link
        to={href}
        aria-current={isActive ? 'page' : undefined}
        className={itemClassName}
        onClick={props.onClick}
      >
        {content}
      </Link>
    );
  return (
    <button
      type="button"
      aria-current={isActive ? 'page' : undefined}
      {...props}
      className={itemClassName}
    >
      {content}
    </button>
  );
}
