import { Drawer, DrawerContent } from '~/components/ui/drawer';
import { useDesktopQuery } from '~/hooks/use-media-query';
import { cn } from '~/lib/utils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
  children?: React.ReactNode;
}

export default function SocialNoteMobileDrawer({
  open,
  onOpenChange,
  className,
  children,
}: Props) {
  const isDesktop = useDesktopQuery();

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      direction={isDesktop ? 'right' : 'bottom'}
    >
      <DrawerContent
        onClick={(e) => {
          e.stopPropagation();
        }}
        className={cn('w-full max-w-lg', className)}
      >
        {children}
      </DrawerContent>
    </Drawer>
  );
}
