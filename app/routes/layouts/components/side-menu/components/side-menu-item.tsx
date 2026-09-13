import type { ComponentProps, ComponentType } from 'react';
import { cn } from 'tailwind-variants';

type SideMenuItemProps = ComponentProps<'button'> & {
  icon: ComponentType<{ className?: string }>;
  label: string;
  isActive?: boolean;
};

export default function SideMenuItem({
  icon: Icon,
  label,
  isActive = false,
  className,
  ...props
}: SideMenuItemProps) {
  return (
    <button
      type="button"
      aria-current={isActive ? 'page' : undefined}
      {...props}
      className={cn(
        'flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-base font-medium transition-colors outline-none hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus',
        isActive ? 'text-foreground' : 'text-muted-foreground',
        className,
      )}
    >
      <Icon className="size-5 shrink-0" />
      <span>{label}</span>
    </button>
  );
}
