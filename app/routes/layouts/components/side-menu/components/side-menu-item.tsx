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
        'flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-medium transition-colors outline-none hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus t:h-11 t:gap-3 t:rounded-xl t:px-3 t:text-base',
        isActive ? 'text-foreground' : 'text-muted-foreground',
        className,
      )}
    >
      <Icon className="size-4 shrink-0 t:size-5" />
      <span>{label}</span>
    </button>
  );
}
