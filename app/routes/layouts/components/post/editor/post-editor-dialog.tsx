import { useEffect } from 'react';

import { Dialog, DialogContent } from '~/components/ui/dialog';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { useSideBarStore } from '~/stores/use-side-bar-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

interface Props {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  children?: React.ReactNode;
}

export default function PostEditorDialog({
  open,
  onOpenChange,
  className,
  children,
}: Props) {
  const { user } = useRootLoaderData();
  const {
    setLoginOpen: setLoginOpenSideBar,
    setWritePostOpen: setWritePostOpenSideBar,
    setEditPostOpen: setEditPostOpenSideBar,
  } = useSideBarStore();
  const {
    setLoginOpen: setLoginOpenSideMenu,
    setWritePostOpen: setWritePostOpenSideMenu,
    setEditPostOpen: setEditPostOpenSideMenu,
  } = useSideMenuStore();

  useEffect(() => {
    if (!open || user) return;
    onOpenChange?.(false);
    setWritePostOpenSideBar(false);
    setEditPostOpenSideBar(false);
    setWritePostOpenSideMenu(false);
    setEditPostOpenSideMenu(false);
    setLoginOpenSideBar(true);
    setLoginOpenSideMenu(true);
  }, [
    open,
    user,
    onOpenChange,
    setWritePostOpenSideBar,
    setEditPostOpenSideBar,
    setWritePostOpenSideMenu,
    setEditPostOpenSideMenu,
    setLoginOpenSideBar,
    setLoginOpenSideMenu,
  ]);

  return (
    <Dialog open={open && !!user} onOpenChange={onOpenChange}>
      <DialogContent
        onClick={(e) => {
          e.stopPropagation();
        }}
        showCloseButton={false}
        className={cn('w-full max-w-199.5! p-0', className)}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}
